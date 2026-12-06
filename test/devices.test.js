import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, testConnection } from '../src/devices/index.js';
import {
  KETTLE_UNREACHABLE_TRIGGER,
  WATER_READY_TRIGGER,
  FEATURE,
  featureExternalId,
  findAddress,
  pollKettle,
  resetKnownStates,
  setHeating,
} from '../src/devices/kettle.js';
import { normalizeConfig } from '../src/config.js';
import { closedAddress, startFakeKettle } from './fakeKettle.js';

const configFor = (...hosts) => normalizeConfig({ hosts: hosts.join(',') });

test('no configured address, no device', () => {
  assert.deepEqual(buildDiscoveredDevices(createFakeGladys(), normalizeConfig()), []);
});

test('Gladys accepts the discovery payload, one device per address', async () => {
  const gladys = createFakeGladys();
  const devices = buildDiscoveredDevices(gladys, configFor('192.168.1.20', '192.168.1.21:2081'));
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  assert.equal(new Set(devices.map((d) => d.external_id)).size, 2);
});

test('every feature carries the columns Gladys stores NOT NULL', () => {
  const [device] = buildDiscoveredDevices(createFakeGladys(), configFor('192.168.1.20'));
  for (const feature of device.features) {
    for (const key of ['name', 'min', 'max', 'read_only', 'has_feedback']) {
      assert.notEqual(feature[key], undefined, `${feature.name}.${key}`);
    }
    assert.ok(feature.min <= feature.max);
  }
});

test('findAddress routes an external_id back to its configured address', () => {
  const gladys = createFakeGladys();
  const config = configFor('192.168.1.20', '192.168.1.21');
  const [, second] = buildDiscoveredDevices(gladys, config);
  assert.equal(findAddress(gladys, config, second.external_id), '192.168.1.21');
  assert.equal(findAddress(gladys, config, 'ext:other'), undefined);
});

test('a poll publishes the temperature and the switch state', async (t) => {
  resetKnownStates();
  const kettle = await startFakeKettle({ status: 1, temperature: 63 });
  t.after(kettle.close);
  const gladys = createFakeGladys();
  assert.equal(await pollKettle(gladys, kettle.address), true);
  const published = Object.fromEntries(
    gladys.fake.states.map((s) => [s.device_feature_external_id, s.state]),
  );
  assert.equal(published[featureExternalId(gladys, kettle.address, FEATURE.TEMPERATURE)], 63);
  assert.equal(published[featureExternalId(gladys, kettle.address, FEATURE.HEATING)], 1);
});

test('water_ready fires once when a heating cycle ends, with declared data', async (t) => {
  resetKnownStates();
  const kettle = await startFakeKettle({ status: 1, temperature: 80 });
  t.after(kettle.close);
  const gladys = createFakeGladys();
  await pollKettle(gladys, kettle.address);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'still heating');
  kettle.state.status = 3; // cycle finished
  kettle.state.temperature = 100;
  await pollKettle(gladys, kettle.address);
  await pollKettle(gladys, kettle.address);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [event] = gladys.fake.sceneEvents;
  assert.equal(event.key, WATER_READY_TRIGGER);
  assert.deepEqual(event.data, {
    device: buildDiscoveredDevices(gladys, configFor(kettle.address))[0].external_id,
    temperature: 100,
  });
});

test('a cancelled cycle (back to ready) is not "water ready"', async (t) => {
  resetKnownStates();
  const kettle = await startFakeKettle({ status: 1, temperature: 50 });
  t.after(kettle.close);
  const gladys = createFakeGladys();
  await pollKettle(gladys, kettle.address);
  kettle.state.status = 0;
  await pollKettle(gladys, kettle.address);
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

test('kettle_unreachable fires once per outage, and never throws', async () => {
  resetKnownStates();
  const address = await closedAddress();
  const gladys = createFakeGladys();
  assert.equal(await pollKettle(gladys, address), false);
  assert.equal(await pollKettle(gladys, address), false);
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, KETTLE_UNREACHABLE_TRIGGER);
});

test('the switch heats to the configured target, and stops', async (t) => {
  resetKnownStates();
  const kettle = await startFakeKettle();
  t.after(kettle.close);
  const gladys = createFakeGladys();
  const config = normalizeConfig({ hosts: kettle.address, target_temperature: 70 });
  await setHeating(gladys, kettle.address, 1, config);
  assert.equal(kettle.received[0][1], 70);
  assert.equal(gladys.fake.states.at(-2).state, 1);
  await setHeating(gladys, kettle.address, 0, config);
  assert.equal(kettle.state.status, 0);
});

test('a command to an unreachable kettle fails, so Gladys shows the error', async () => {
  resetKnownStates();
  const address = await closedAddress();
  await assert.rejects(setHeating(createFakeGladys(), address, 1, configFor(address)));
});

test('test_connection answers in four languages', async (t) => {
  const kettle = await startFakeKettle({ status: 0, temperature: 21 });
  t.after(kettle.close);
  const message = await testConnection(configFor(kettle.address, await closedAddress()));
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /OK \(21 °C\)/);
  }
  assert.match(message.en, /unreachable/);
  assert.match((await testConnection(normalizeConfig())).fr, /adresse/);
});
