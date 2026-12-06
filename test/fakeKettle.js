// Loopback TCP server playing a Smarter iKettle: no network involved.
import net from 'node:net';
import { COMMANDS, RESPONSES, TERMINATOR } from '../src/kettle/protocol.js';

export const statusFrame = (status, temperature) =>
  Buffer.from([RESPONSES.STATUS, status, temperature, 0x00, 0x10, TERMINATOR]);

/**
 * `state` is `{ status, temperature }` (status as a byte code). A heat command
 * switches it to heating (1), a stop to ready (0). `received` records the
 * commands. Resolves `{ address, received, state, close }`.
 */
export async function startFakeKettle(state = { status: 0, temperature: 20 }) {
  const received = [];
  const server = net.createServer((socket) => {
    socket.on('error', () => {});
    // Like the real kettle: a status frame is pushed on connection.
    socket.write(statusFrame(state.status, state.temperature));
    socket.on('data', (data) => {
      received.push(Buffer.from(data));
      if (data[0] === COMMANDS.HEAT) state.status = 1;
      if (data[0] === COMMANDS.STOP) state.status = 0;
      socket.write(statusFrame(state.status, state.temperature));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    address: `127.0.0.1:${server.address().port}`,
    received,
    state,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** An address nobody listens on: a bound then closed loopback port. */
export async function closedAddress() {
  const kettle = await startFakeKettle();
  await kettle.close();
  return kettle.address;
}
