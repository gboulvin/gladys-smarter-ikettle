// -----------------------------------------------------------------------------
// Wire protocol of the Smarter iKettle (2.0), spoken over the local network:
// a plain TCP socket on port 2081, every frame ending with the 0x7e byte.
//
// The protocol is not published by Smarter: the codes below come from the
// community reverse-engineering work the Home Assistant integration builds on.
// They are all gathered in this file, so a firmware that behaves differently
// is fixed here and nowhere else. Pure functions: no socket, easy to test.
// -----------------------------------------------------------------------------

export const DEFAULT_PORT = 2081;
export const TERMINATOR = 0x7e;

// Frames sent to the kettle.
export const COMMANDS = {
  INFO: 0x64,
  HEAT: 0x15,
  STOP: 0x16,
};

// Frames sent by the kettle (it pushes a status frame as soon as one connects).
export const RESPONSES = {
  STATUS: 0x14,
  INFO: 0x65,
};

// Status byte of a status frame, as readable keys (also the widget vocabulary).
export const KETTLE_STATUS = {
  READY: 'ready',
  HEATING: 'heating',
  KEEPING_WARM: 'keeping_warm',
  CYCLE_FINISHED: 'cycle_finished',
  BABY_COOLING: 'baby_cooling',
  UNKNOWN: 'unknown',
};

const STATUS_BY_CODE = [
  KETTLE_STATUS.READY,
  KETTLE_STATUS.HEATING,
  KETTLE_STATUS.KEEPING_WARM,
  KETTLE_STATUS.CYCLE_FINISHED,
  KETTLE_STATUS.BABY_COOLING,
];

export const MIN_TEMPERATURE = 20;
export const MAX_TEMPERATURE = 100;
export const MAX_KEEP_WARM_MINUTES = 30;

/** The kettle is working on the water (heating it, or cooling it for a baby). */
export function isBusy(status) {
  return status === KETTLE_STATUS.HEATING || status === KETTLE_STATUS.BABY_COOLING;
}

const clampInt = (value, min, max) => Math.min(max, Math.max(min, Math.round(Number(value))));

export function encodeInfoRequest() {
  return Buffer.from([COMMANDS.INFO, TERMINATOR]);
}

export function encodeStop() {
  return Buffer.from([COMMANDS.STOP, TERMINATOR]);
}

/**
 * Heat the water to `temperature` °C (20 to 100), then keep it warm for
 * `keepWarmMinutes` (0 to 30, 0 = do not keep warm). Out of range values are
 * clamped: the kettle must never receive a byte it did not expect.
 */
export function encodeHeat({ temperature = MAX_TEMPERATURE, keepWarmMinutes = 0 } = {}) {
  return Buffer.from([
    COMMANDS.HEAT,
    clampInt(temperature, MIN_TEMPERATURE, MAX_TEMPERATURE),
    0x00, // formula (baby milk) mode: off
    0x00, // formula temperature: unused
    clampInt(keepWarmMinutes, 0, MAX_KEEP_WARM_MINUTES),
    TERMINATOR,
  ]);
}

/**
 * Stream parser: TCP delivers frames cut anywhere, so bytes are accumulated
 * and a frame is returned once its terminator arrived.
 */
export function createFrameParser() {
  let pending = Buffer.alloc(0);
  return {
    push(chunk) {
      pending = Buffer.concat([pending, chunk]);
      const frames = [];
      let end = pending.indexOf(TERMINATOR);
      while (end !== -1) {
        if (end > 0) {
          frames.push(pending.subarray(0, end));
        }
        pending = pending.subarray(end + 1);
        end = pending.indexOf(TERMINATOR);
      }
      return frames;
    },
  };
}

/**
 * Decode one frame (terminator excluded) into
 * `{ type: 'status', status, temperature, waterSensor }`, `{ type: 'info' }`
 * or `{ type: 'unknown' }` (never throws: a strange frame is just ignored).
 */
export function decodeFrame(frame) {
  if (frame[0] === RESPONSES.STATUS && frame.length >= 5) {
    return {
      type: 'status',
      status: STATUS_BY_CODE[frame[1]] ?? KETTLE_STATUS.UNKNOWN,
      temperature: frame[2],
      waterSensor: (frame[3] << 8) | frame[4],
    };
  }
  if (frame[0] === RESPONSES.INFO) {
    return { type: 'info', model: frame[1], firmware: frame[2] };
  }
  return { type: 'unknown' };
}
