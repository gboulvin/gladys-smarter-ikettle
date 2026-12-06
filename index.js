// -----------------------------------------------------------------------------
// Entry point of the Smarter iKettle integration: SDK wiring only. The kettle
// logic lives in src/kettle/ (protocol, TCP client) and src/devices/.
// Handlers are registered BEFORE connect(); the SDK reads GLADYS_HOST_API_URL,
// GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR by itself.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, testConnection } from './src/devices/index.js';
import { findAddress, pollKettle, resetKnownStates, setHeating } from './src/devices/kettle.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// --- Discovery: the kettles of the configuration -----------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the configured kettles');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Command: the user acts on the heating switch ---------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  const address = findAddress(gladys, config, device.external_id);
  if (!address) {
    throw new Error(`Unknown kettle ${device.external_id}`);
  }
  await setHeating(gladys, address, value, config);
});

// --- Polling: Gladys asks to refresh a kettle (once a minute) ----------------
gladys.onPoll(async (device) => {
  const address = findAddress(gladys, config, device.external_id);
  if (address) {
    await pollKettle(gladys, address);
  }
});

// --- Manifest action: "Test the connection" button ---------------------------
gladys.onAction('test_connection', () => testConnection(config));

// --- Scene actions and widgets ----------------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  resetKnownStates();
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    refreshWidgets(gladys);
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, prüfen Sie die Protokolle.',
        es: 'La inicialización falló, consulte los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Smarter iKettle integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
