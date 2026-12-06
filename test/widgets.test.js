import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { pollKettle, resetKnownStates } from '../src/devices/kettle.js';
import { KETTLE_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { startFakeKettle } from './fakeKettle.js';

const widget = WIDGETS[KETTLE_STATUS_WIDGET];
const getContent = (gladys, config) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config });

test('without a configured kettle the widget explains what to do', async () => {
  const content = await getContent(createFakeGladys(), normalizeConfig());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the content is valid before and after a poll, with live tiles on real features', async (t) => {
  resetKnownStates();
  const kettle = await startFakeKettle({ status: 1, temperature: 70 });
  t.after(kettle.close);
  const gladys = createFakeGladys();
  const config = normalizeConfig({ hosts: kettle.address });
  assert.deepEqual(validateWidgetContent(await getContent(gladys, config)), []);
  await pollKettle(gladys, kettle.address);
  const content = await getContent(gladys, config);
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = new Set(
    buildDiscoveredDevices(gladys, config).flatMap((d) => d.features.map((f) => f.external_id)),
  );
  const tiles = content.components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) assert.ok(featureIds.has(tile.device_feature));
  const status = content.components.find((c) => c.type === 'status');
  assert.equal(status.items[0].value.en, 'Heating');
});

test('the boil and stop buttons act on the kettle and answer a short toast', async (t) => {
  resetKnownStates();
  const kettle = await startFakeKettle();
  t.after(kettle.close);
  const gladys = createFakeGladys();
  const config = normalizeConfig({ hosts: kettle.address });
  const buttons = (await getContent(gladys, config)).components.filter((c) => c.action);
  assert.equal(buttons.length, 2);
  for (const { action } of buttons) {
    const message = await widget.action(gladys, {
      actionKey: action.key,
      params: action.params,
      settings: {},
      config,
    });
    for (const lang of ['en', 'fr', 'de', 'es']) {
      assert.ok(message[lang] && message[lang].length <= 200);
    }
  }
  assert.equal(kettle.state.status, 0, 'boil then stop');
});

test('an unknown widget action or kettle fails', async () => {
  const gladys = createFakeGladys();
  const config = normalizeConfig({ hosts: '192.168.1.20' });
  const [{ external_id: device }] = buildDiscoveredDevices(gladys, config);
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', params: { device }, settings: {}, config }),
    /Unknown widget action/,
  );
  await assert.rejects(
    widget.action(gladys, { actionKey: 'boil', params: { device: 'x' }, settings: {}, config }),
    /Unknown kettle/,
  );
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
