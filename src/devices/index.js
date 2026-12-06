// -----------------------------------------------------------------------------
// Device registry: the integration has one device type, the kettle, created
// once per address of the configuration (see kettle.js).
// -----------------------------------------------------------------------------

import { buildDevice, WATER_READY_TRIGGER, KETTLE_UNREACHABLE_TRIGGER } from './kettle.js';
import { readStatus } from '../kettle/client.js';

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = [WATER_READY_TRIGGER, KETTLE_UNREACHABLE_TRIGGER];

/** Discovery payload for Gladys: one device per configured address. */
export function buildDiscoveredDevices(gladys, config) {
  return config.kettleHosts.map((address) => buildDevice(gladys, address));
}

/**
 * Handler of the `test_connection` manifest action: try every configured
 * kettle and say what was found, under the button (4 languages).
 */
export async function testConnection(config) {
  if (config.kettleHosts.length === 0) {
    return {
      en: 'Enter at least one kettle address first.',
      fr: "Saisissez d'abord au moins une adresse de bouilloire.",
      de: 'Geben Sie zuerst mindestens eine Adresse ein.',
      es: 'Introduzca primero al menos una dirección.',
    };
  }
  const results = await Promise.all(
    config.kettleHosts.map(async (address) => {
      try {
        const { temperature } = await readStatus(address);
        return { address, temperature };
      } catch {
        return { address, temperature: null };
      }
    }),
  );
  const line = (ok, ko) =>
    results
      .map((r) => (r.temperature === null ? `${r.address}: ${ko}` : `${r.address}: ${ok(r)}`))
      .join(' | ');
  return {
    en: line((r) => `OK (${r.temperature} °C)`, 'unreachable'),
    fr: line((r) => `OK (${r.temperature} °C)`, 'injoignable'),
    de: line((r) => `OK (${r.temperature} °C)`, 'nicht erreichbar'),
    es: line((r) => `OK (${r.temperature} °C)`, 'inaccesible'),
  };
}
