// -----------------------------------------------------------------------------
// Dashboard widget: the state of the kettles and two shortcut buttons.
//
// The temperature tile is LIVE (bound to the published feature); the status
// row is computed from the last poll, and the widget is nudged each time a
// status changes (see kettle.js). `params` of a button are declared here and
// sent back as-is: the handler never receives user input.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import {
  WIDGET_KEY,
  deviceExternalId,
  featureExternalId,
  FEATURE,
  findAddress,
  lastKnownState,
  startHeating,
  stopHeating,
} from './devices/kettle.js';
import { KETTLE_STATUS } from './kettle/protocol.js';

const logger = createLogger({ name: 'widgets' });

export const KETTLE_STATUS_WIDGET = WIDGET_KEY;

const ACTIONS = { BOIL: 'boil', STOP: 'stop' };

const STATUS_LABELS = {
  [KETTLE_STATUS.READY]: {
    value: { en: 'Ready', fr: 'Prête', de: 'Bereit', es: 'Lista' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [KETTLE_STATUS.HEATING]: {
    value: { en: 'Heating', fr: 'Chauffe', de: 'Heizt', es: 'Calentando' },
    color: WIDGET_COLORS.WARNING,
  },
  [KETTLE_STATUS.KEEPING_WARM]: {
    value: { en: 'Keeping warm', fr: 'Maintien au chaud', de: 'Warmhalten', es: 'Mantiene calor' },
    color: WIDGET_COLORS.INFO,
  },
  [KETTLE_STATUS.CYCLE_FINISHED]: {
    value: { en: 'Done', fr: 'Terminé', de: 'Fertig', es: 'Terminado' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [KETTLE_STATUS.BABY_COOLING]: {
    value: { en: 'Cooling', fr: 'Refroidit', de: 'Kühlt ab', es: 'Enfriando' },
    color: WIDGET_COLORS.INFO,
  },
  [KETTLE_STATUS.UNKNOWN]: {
    value: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
    color: WIDGET_COLORS.NEUTRAL,
  },
};

const NO_DATA = {
  value: {
    en: 'No data yet',
    fr: 'Pas encore de données',
    de: 'Noch keine Daten',
    es: 'Sin datos',
  },
  color: WIDGET_COLORS.NEUTRAL,
};

function kettleComponents(gladys, address) {
  const state = lastKnownState(address);
  const { value, color } = state ? STATUS_LABELS[state.status] : NO_DATA;
  const device = deviceExternalId(gladys, address);
  return [
    { type: 'text', text: address, variant: 'heading' },
    {
      type: 'value',
      label: { en: 'Water', fr: 'Eau', de: 'Wasser', es: 'Agua' },
      icon: 'thermometer',
      device_feature: featureExternalId(gladys, address, FEATURE.TEMPERATURE),
    },
    {
      type: 'status',
      items: [
        {
          label: { en: 'Status', fr: 'État', de: 'Status', es: 'Estado' },
          icon: 'coffee',
          value,
          color,
        },
      ],
    },
    {
      type: 'button',
      label: { en: 'Boil', fr: 'Faire bouillir', de: 'Aufkochen', es: 'Hervir' },
      icon: 'play',
      style: 'primary',
      action: { key: ACTIONS.BOIL, params: { device } },
    },
    {
      type: 'button',
      label: { en: 'Stop', fr: 'Arrêter', de: 'Stopp', es: 'Detener' },
      icon: 'square',
      style: 'secondary',
      action: { key: ACTIONS.STOP, params: { device } },
    },
  ];
}

export const WIDGETS = {
  [KETTLE_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${KETTLE_STATUS_WIDGET}`);
      if (config.kettleHosts.length === 0) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: {
                en: 'Add the address of your kettle in the integration configuration.',
                fr: "Ajoutez l'adresse de votre bouilloire dans la configuration de l'intégration.",
                de: 'Fügen Sie die Adresse Ihres Wasserkochers in der Konfiguration hinzu.',
                es: 'Añada la dirección de su hervidor en la configuración de la integración.',
              },
            },
          ],
        };
      }
      return {
        ttl_seconds: 60,
        components: config.kettleHosts.flatMap((address) => kettleComponents(gladys, address)),
      };
    },

    async action(gladys, { actionKey, params, config }) {
      logger.info(`onWidgetAction <- ${KETTLE_STATUS_WIDGET}.${actionKey}`);
      const address = findAddress(gladys, config, params.device);
      if (!address) {
        throw new Error(`Unknown kettle: ${params.device}`);
      }
      if (actionKey === ACTIONS.BOIL) {
        await startHeating(gladys, address, {
          temperature: config.target_temperature,
          keepWarmMinutes: config.keep_warm_minutes,
        });
        return {
          en: 'The kettle is heating.',
          fr: 'La bouilloire chauffe.',
          de: 'Der Wasserkocher heizt.',
          es: 'El hervidor está calentando.',
        };
      }
      if (actionKey === ACTIONS.STOP) {
        await stopHeating(gladys, address);
        return {
          en: 'The kettle is stopped.',
          fr: 'La bouilloire est arrêtée.',
          de: 'Der Wasserkocher ist gestoppt.',
          es: 'El hervidor está detenido.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now (after a config change). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
