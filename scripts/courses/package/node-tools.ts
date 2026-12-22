/**
 * Node's own zlib, as the zip reader takes it (package/unzip.ts). For the command line, the tests and the desktop
 * application's main process; a page hands the reader its own tools instead.
 */
import { crc32, inflateRawSync } from "node:zlib";
import type { UnzipTools } from "./unzip.ts";

export const NODE_UNZIP: UnzipTools = {
  inflate(data, limit) {
    // Stops with an error past `limit` bytes; Node asks for a limit of at least one.
    const { buffer, engine } = inflateRawSync(data, { maxOutputLength: Math.max(1, limit), info: true }) as unknown as { buffer: Buffer; engine: { bytesWritten: number } };
    if (engine.bytesWritten !== data.length) throw new Error("The packed data holds more than one stream.");
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  },
  crc32: data => crc32(data),
};
