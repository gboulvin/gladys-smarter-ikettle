import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, SCENE_TRIGGER_KEYS } from '../src/devices/index.js';
import { resetKnownStates } from '../src/devices/kettle.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { normalizeConfig } from '../src/config.js';
import { startFakeKettle } from './fakeKettle.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

async function setup(t) {
  resetKnownStates();
  const kettle = await startFakeKettle();
  t.after(kettle.close);
  const gladys = createFakeGladys();
  const config = normalizeConfig({ hosts: kettle.address });
  const [device] = buildDiscoveredDevices(gladys, config);
  return { kettle, gladys, config, device: device.external_id };
}

test('boil_water heats to the chosen temperature and returns the declared outputs', async (t) => {
  const { kettle, gladys, config, device } = await setup(t);
  const outputs = await SCENE_ACTIONS.boil_water(gladys, {
    fields: { device, temperature: 85, keep_warm_minutes: 15 },
    config,
  });
  assert.deepEqual(outputs, { started: true });
  assert.equal(kettle.received[0][1], 85);
  assert.equal(kettle.received[0][4], 15);
  const declared = keysOf(manifest.scene_actions.find((a) => a.key === 'boil_water').outputs);
  assert.deepEqual(Object.keys(outputs), declared);
});

test('boil_water falls back to the configured target', async (t) => {
  const { kettle, gladys, config, device } = await setup(t);
  await SCENE_ACTIONS.boil_water(gladys, { fields: { device }, config });
  assert.equal(kettle.received[0][1], config.target_temperature);
});

test('stop_kettle stops the cycle', async (t) => {
  const { kettle, gladys, config, device } = await setup(t);
  kettle.state.status = 1;
  const outputs = await SCENE_ACTIONS.stop_kettle(gladys, { fields: { device }, config });
  assert.deepEqual(outputs, { stopped: true });
  assert.equal(kettle.state.status, 0);
});

test('a scene action on an unknown device fails', async () => {
  await assert.rejects(
    SCENE_ACTIONS.stop_kettle(createFakeGladys(), {
      fields: { device: 'ext:nope' },
      config: normalizeConfig(),
    }),
    /Unknown kettle/,
  );
});

test('trigger data only carries keys the triggers declare', async (t) => {
  const { kettle, gladys } = await setup(t);
  const { pollKettle } = await import('../src/devices/kettle.js');
  await pollKettle(gladys, kettle.address); // ready
  kettle.state.status = 1;
  await pollKettle(gladys, kettle.address);
  kettle.state.status = 3;
  await pollKettle(gladys, kettle.address);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
  const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
  for (const dataKey of Object.keys(data)) {
    assert.ok(declared.includes(dataKey), `data.${dataKey} would be dropped by the core`);
  }
  assert.deepEqual([...SCENE_TRIGGER_KEYS].sort(), keysOf(manifest.scene_triggers).sort());
});
