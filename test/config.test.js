import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_CONFIG, normalizeConfig, parseHosts } from '../src/config.js';

test('normalizeConfig returns the defaults and no kettle without argument', () => {
  assert.deepEqual(normalizeConfig(), { ...DEFAULT_CONFIG, kettleHosts: [] });
});

test('parseHosts splits on commas, spaces and lines, and removes duplicates', () => {
  assert.deepEqual(parseHosts('192.168.1.2, 192.168.1.3\n192.168.1.2;kettle.lan'), [
    '192.168.1.2',
    '192.168.1.3',
    'kettle.lan',
  ]);
  assert.deepEqual(parseHosts(undefined), []);
});

test('numbers coming from a form are coerced, out of range values fall back', () => {
  const config = normalizeConfig({ target_temperature: '80', keep_warm_minutes: '10' });
  assert.equal(config.target_temperature, 80);
  assert.equal(config.keep_warm_minutes, 10);
  const bad = normalizeConfig({ target_temperature: 500, keep_warm_minutes: -1 });
  assert.equal(bad.target_temperature, DEFAULT_CONFIG.target_temperature);
  assert.equal(bad.keep_warm_minutes, DEFAULT_CONFIG.keep_warm_minutes);
});
