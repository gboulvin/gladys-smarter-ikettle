// -----------------------------------------------------------------------------
// Device type: SMARTER IKETTLE, one device per address of the configuration.
//
//   - `heating` (switch): ON starts a heating cycle to the configured target
//     temperature, OFF stops it. Its state follows the kettle status.
//   - `temperature` (sensor): the temperature of the water, in °C.
//
// The kettle is polled once a minute (the fastest pace Gladys allows). The
// polls also detect two events fired as scene triggers: the water is ready
// (a heating cycle ended) and the kettle became unreachable.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import * as client from '../kettle/client.js';
import { KETTLE_STATUS, isBusy } from '../kettle/protocol.js';

const DEVICE_TYPE = 'ikettle';

const logger = createLogger({ name: DEVICE_TYPE });

export const FEATURE = { HEATING: 'heating', TEMPERATURE: 'temperature' };

// Scene trigger keys, as declared in the manifest. Keys are forever.
export const WATER_READY_TRIGGER = 'water_ready';
export const KETTLE_UNREACHABLE_TRIGGER = 'kettle_unreachable';

// Key of the dashboard widget showing the kettles (see src/widgets.js).
export const WIDGET_KEY = 'kettle_status';

// Last known state of each kettle, by address (in memory: rebuilt by the polls).
// `reachable` is undefined until the first poll.
const known = new Map();

/** Forget everything known (tests, and a configuration change). */
export function resetKnownStates() {
  known.clear();
}

/** Last known state of a kettle, `undefined` before the first successful poll. */
export function lastKnownState(address) {
  return known.get(address)?.state;
}

// The platform id is the address the user configured: the iKettle does not
// expose a serial number over its local protocol. Recommend a fixed address
// (DHCP reservation) in the docs: a new address is a new device.
function platformId(address) {
  return address.replace(/[^a-zA-Z0-9.-]/g, '-');
}

export function deviceExternalId(gladys, address) {
  return gladys.externalIds(DEVICE_TYPE, platformId(address)).device;
}

export function featureExternalId(gladys, address, featureKey) {
  return gladys.externalIds(DEVICE_TYPE, platformId(address)).feature(featureKey);
}

export function buildDevice(gladys, address) {
  const ids = gladys.externalIds(DEVICE_TYPE, platformId(address));
  return {
    name: `Smarter iKettle ${address}`,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Heating',
        external_id: ids.feature(FEATURE.HEATING),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Water temperature',
        external_id: ids.feature(FEATURE.TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: 0,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
    ],
  };
}

/** The configured address owning a device external_id, `undefined` if none. */
export function findAddress(gladys, config, externalId) {
  return config.kettleHosts.find((address) => deviceExternalId(gladys, address) === externalId);
}

// Publish what a status frame says, and fire the events it reveals.
async function applyState(gladys, address, state) {
  const previous = known.get(address);
  known.set(address, { reachable: true, state });

  await gladys.publishChangedStates(
    [
      {
        device_feature_external_id: featureExternalId(gladys, address, FEATURE.HEATING),
        state: isBusy(state.status) ? 1 : 0,
      },
      {
        device_feature_external_id: featureExternalId(gladys, address, FEATURE.TEMPERATURE),
        state: state.temperature,
      },
    ],
    { heartbeat: 30 * 60 * 1000 },
  );

  const changed = previous?.state?.status !== state.status;
  // A cycle ended: the kettle was heating and is not anymore. A kettle that
  // keeps the water warm has reached its temperature too.
  const cycleEnded = previous?.state && isBusy(previous.state.status) && !isBusy(state.status);
  if (cycleEnded && state.status !== KETTLE_STATUS.READY) {
    await gladys.publishSceneEvent(WATER_READY_TRIGGER, {
      device: deviceExternalId(gladys, address),
      temperature: state.temperature,
    });
  }
  if (changed) {
    gladys.requestWidgetRefresh(WIDGET_KEY);
  }
}

async function markUnreachable(gladys, address, err) {
  const previous = known.get(address);
  logger.warn(`Kettle ${address} unreachable: ${err.message}`);
  known.set(address, { reachable: false, state: previous?.state });
  // One event per outage, not one per failed poll.
  if (previous?.reachable !== false) {
    await gladys.publishSceneEvent(KETTLE_UNREACHABLE_TRIGGER, {
      device: deviceExternalId(gladys, address),
    });
    gladys.requestWidgetRefresh(WIDGET_KEY);
  }
}

/** Read one kettle and publish its states. Never throws on a network failure. */
export async function pollKettle(gladys, address) {
  try {
    await applyState(gladys, address, await client.readStatus(address));
    return true;
  } catch (err) {
    await markUnreachable(gladys, address, err);
    return false;
  }
}

/** Start a heating cycle. Throws when the kettle cannot be reached. */
export async function startHeating(gladys, address, { temperature, keepWarmMinutes }) {
  logger.info(`Heating ${address} to ${temperature} °C (keep warm ${keepWarmMinutes} min)`);
  const state = await client.heat(address, { temperature, keepWarmMinutes });
  await applyState(gladys, address, state);
}

/** Stop the current cycle. Throws when the kettle cannot be reached. */
export async function stopHeating(gladys, address) {
  logger.info(`Stopping ${address}`);
  await applyState(gladys, address, await client.stop(address));
}

/** The switch of Gladys: 1 heats to the configured target, 0 stops. */
export async function setHeating(gladys, address, value, config) {
  if (value === 1) {
    return startHeating(gladys, address, {
      temperature: config.target_temperature,
      keepWarmMinutes: config.keep_warm_minutes,
    });
  }
  return stopHeating(gladys, address);
}
