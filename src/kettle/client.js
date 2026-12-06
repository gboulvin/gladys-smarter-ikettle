// -----------------------------------------------------------------------------
// Local TCP client of a Smarter iKettle: one short-lived connection per
// operation. The kettle only accepts a few simultaneous clients (the Smarter
// app is one), so the socket is never held open between two polls.
// -----------------------------------------------------------------------------

import net from 'node:net';
import {
  DEFAULT_PORT,
  createFrameParser,
  decodeFrame,
  encodeHeat,
  encodeStop,
} from './protocol.js';

export const DEFAULT_TIMEOUT_MS = 5000;

// After a command, the kettle may still push a status computed BEFORE it:
// keep listening this long and answer with the last status received.
export const SETTLE_MS = 300;

/**
 * Split a configured address, "192.168.1.20" or "192.168.1.20:2081".
 */
export function parseAddress(address) {
  const match = /^(.+?)(?::(\d{1,5}))?$/.exec(address.trim());
  return { host: match[1], port: match[2] ? Number(match[2]) : DEFAULT_PORT };
}

/**
 * Open a connection, optionally send a command, and resolve with the first
 * status frame received (after the command, when there is one). Rejects on a
 * refused connection, a socket error or the timeout.
 */
export function exchange(address, { command, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  const { host, port } = parseAddress(address);
  return new Promise((resolve, reject) => {
    const socket = net.connect({ host, port });
    const parser = createFrameParser();
    let settled = false;
    let commandSent = command === undefined;
    let settleTimer;

    const finish = (err, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearTimeout(settleTimer);
      socket.destroy();
      if (err) reject(err);
      else resolve(result);
    };
    const timer = setTimeout(
      () => finish(new Error(`No answer from ${address} within ${timeoutMs} ms`)),
      timeoutMs,
    );

    socket.on('error', (err) => finish(err));
    socket.on('close', () => finish(new Error(`Connection to ${address} closed`)));
    socket.on('connect', () => {
      if (command !== undefined) {
        socket.write(command, () => {
          commandSent = true;
        });
      }
    });
    socket.on('data', (chunk) => {
      for (const frame of parser.push(chunk)) {
        const decoded = decodeFrame(frame);
        // Frames before the command went out are not its answer.
        if (decoded.type !== 'status' || !commandSent) {
          continue;
        }
        if (command === undefined) {
          finish(null, decoded);
        } else {
          clearTimeout(settleTimer);
          settleTimer = setTimeout(() => finish(null, decoded), SETTLE_MS);
        }
      }
    });
  });
}

/** Read the current status of a kettle: `{ status, temperature, waterSensor }`. */
export function readStatus(address, options) {
  return exchange(address, options);
}

/** Start heating; resolves with the status the kettle reports afterwards. */
export function heat(address, { temperature, keepWarmMinutes, ...options } = {}) {
  return exchange(address, { ...options, command: encodeHeat({ temperature, keepWarmMinutes }) });
}

/** Stop heating; resolves with the status the kettle reports afterwards. */
export function stop(address, options) {
  return exchange(address, { ...options, command: encodeStop() });
}
