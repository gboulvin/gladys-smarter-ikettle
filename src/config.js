// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user from the `config_schema` of
// the manifest. The SDK fetches it (`gladys.getConfig()`) and notifies every
// change (`gladys.onConfigUpdated()`); this module gives it defaults and a
// predictable shape, so the rest of the code never meets `undefined`.
// -----------------------------------------------------------------------------

import { MAX_KEEP_WARM_MINUTES, MAX_TEMPERATURE, MIN_TEMPERATURE } from './kettle/protocol.js';

// Defaults: they MUST stay consistent with the `default` values of the
// manifest `config_schema`.
export const DEFAULT_CONFIG = {
  // Addresses of the kettles ("192.168.1.20", comma or line separated).
  hosts: '',
  // Temperature the on/off switch heats to, in °C.
  target_temperature: 100,
  // Minutes the water is kept warm after the switch heated it (0 = off).
  keep_warm_minutes: 0,
};

function boundedNumber(value, fallback, min, max) {
  const number = Number(value);
  return Number.isFinite(number) && number >= min && number <= max ? number : fallback;
}

/**
 * Split the `hosts` text into a list of unique, non-empty addresses.
 */
export function parseHosts(text) {
  const hosts = String(text ?? '')
    .split(/[\s,;]+/)
    .filter(Boolean);
  return [...new Set(hosts)];
}

/**
 * Merge the user config with the defaults; `kettleHosts` is the parsed list.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const config = {
    ...DEFAULT_CONFIG,
    ...raw,
    // Numbers may arrive as strings from a form.
    target_temperature: boundedNumber(
      raw.target_temperature,
      DEFAULT_CONFIG.target_temperature,
      MIN_TEMPERATURE,
      MAX_TEMPERATURE,
    ),
    keep_warm_minutes: boundedNumber(
      raw.keep_warm_minutes,
      DEFAULT_CONFIG.keep_warm_minutes,
      0,
      MAX_KEEP_WARM_MINUTES,
    ),
  };
  return { ...config, kettleHosts: parseHosts(config.hosts) };
}
