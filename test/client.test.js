import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heat, parseAddress, readStatus, stop } from '../src/kettle/client.js';
import { COMMANDS, KETTLE_STATUS } from '../src/kettle/protocol.js';
import { closedAddress, startFakeKettle } from './fakeKettle.js';

test('parseAddress defaults to port 2081', () => {
  assert.deepEqual(parseAddress('192.168.1.20'), { host: '192.168.1.20', port: 2081 });
  assert.deepEqual(parseAddress(' 10.0.0.5:3000 '), { host: '10.0.0.5', port: 3000 });
});

test('readStatus returns the status pushed by the kettle', async (t) => {
  const kettle = await startFakeKettle({ status: 0, temperature: 42 });
  t.after(kettle.close);
  const state = await readStatus(kettle.address);
  assert.equal(state.status, KETTLE_STATUS.READY);
  assert.equal(state.temperature, 42);
});

test('heat sends the heat command and resolves with the new status', async (t) => {
  const kettle = await startFakeKettle();
  t.after(kettle.close);
  const state = await heat(kettle.address, { temperature: 90, keepWarmMinutes: 5 });
  assert.equal(state.status, KETTLE_STATUS.HEATING);
  assert.equal(kettle.received[0][0], COMMANDS.HEAT);
  assert.equal(kettle.received[0][1], 90);
});

test('stop sends the stop command', async (t) => {
  const kettle = await startFakeKettle({ status: 1, temperature: 60 });
  t.after(kettle.close);
  const state = await stop(kettle.address);
  assert.equal(state.status, KETTLE_STATUS.READY);
  assert.equal(kettle.received[0][0], COMMANDS.STOP);
});

test('an unreachable kettle rejects', async () => {
  await assert.rejects(readStatus(await closedAddress(), { timeoutMs: 500 }));
});
