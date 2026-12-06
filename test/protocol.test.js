import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMMANDS,
  KETTLE_STATUS,
  TERMINATOR,
  createFrameParser,
  decodeFrame,
  encodeHeat,
  encodeInfoRequest,
  encodeStop,
  isBusy,
} from '../src/kettle/protocol.js';

test('commands end with the terminator and start with their code', () => {
  assert.deepEqual([...encodeStop()], [COMMANDS.STOP, TERMINATOR]);
  assert.deepEqual([...encodeInfoRequest()], [COMMANDS.INFO, TERMINATOR]);
  const heat = encodeHeat({ temperature: 80, keepWarmMinutes: 10 });
  assert.equal(heat[0], COMMANDS.HEAT);
  assert.equal(heat[1], 80);
  assert.equal(heat[4], 10);
  assert.equal(heat.at(-1), TERMINATOR);
});

test('encodeHeat clamps out of range values and defaults to boiling', () => {
  assert.equal(encodeHeat({ temperature: 250 })[1], 100);
  assert.equal(encodeHeat({ temperature: 3 })[1], 20);
  assert.equal(encodeHeat({ keepWarmMinutes: 99 })[4], 30);
  assert.equal(encodeHeat()[1], 100);
  assert.equal(encodeHeat()[4], 0);
});

test('the frame parser reassembles frames cut anywhere and splits glued ones', () => {
  const parser = createFrameParser();
  assert.deepEqual(parser.push(Buffer.from([0x14, 0x01])), []);
  const frames = parser.push(Buffer.from([0x32, 0x00, 0x10, 0x7e, 0x65, 0x01, 0x02, 0x7e]));
  assert.equal(frames.length, 2);
  assert.deepEqual([...frames[0]], [0x14, 0x01, 0x32, 0x00, 0x10]);
});

test('decodeFrame reads a status frame', () => {
  const decoded = decodeFrame(Buffer.from([0x14, 0x01, 55, 0x01, 0x02]));
  assert.deepEqual(decoded, {
    type: 'status',
    status: KETTLE_STATUS.HEATING,
    temperature: 55,
    waterSensor: 0x0102,
  });
});

test('decodeFrame tolerates unknown codes and short frames', () => {
  assert.equal(decodeFrame(Buffer.from([0x14, 0x63, 20, 0, 0])).status, KETTLE_STATUS.UNKNOWN);
  assert.equal(decodeFrame(Buffer.from([0x14, 0x01])).type, 'unknown');
  assert.equal(decodeFrame(Buffer.from([0x99])).type, 'unknown');
});

test('only heating and baby cooling count as busy', () => {
  assert.equal(isBusy(KETTLE_STATUS.HEATING), true);
  assert.equal(isBusy(KETTLE_STATUS.BABY_COOLING), true);
  assert.equal(isBusy(KETTLE_STATUS.KEEPING_WARM), false);
  assert.equal(isBusy(KETTLE_STATUS.READY), false);
});
