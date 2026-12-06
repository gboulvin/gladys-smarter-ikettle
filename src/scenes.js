// -----------------------------------------------------------------------------
// Scene actions, declared in the manifest `scene_actions` field and registered
// by index.js with `gladys.onSceneAction(key, ...)`. `fields` arrive resolved
// (a `"source": "devices"` field is the device external_id); the returned
// object holds the declared scalar `outputs`. Throwing fails this action only.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findAddress, startHeating, stopHeating } from './devices/kettle.js';

const logger = createLogger({ name: 'scenes' });

function addressOf(gladys, config, externalId) {
  const address = findAddress(gladys, config, externalId);
  if (!address) {
    throw new Error(`Unknown kettle: ${externalId}`);
  }
  return address;
}

export const SCENE_ACTIONS = {
  async boil_water(gladys, { fields, config }) {
    logger.info(`Scene action boil_water <- ${fields.device}`);
    const address = addressOf(gladys, config, fields.device);
    await startHeating(gladys, address, {
      temperature: fields.temperature ?? config.target_temperature,
      keepWarmMinutes: fields.keep_warm_minutes ?? config.keep_warm_minutes,
    });
    return { started: true };
  },

  async stop_kettle(gladys, { fields, config }) {
    logger.info(`Scene action stop_kettle <- ${fields.device}`);
    await stopHeating(gladys, addressOf(gladys, config, fields.device));
    return { stopped: true };
  },
};
