import net from "node:net";

export class MalwareDetectedError extends Error {
  constructor(public readonly signature: string) {
    super(`Malware detected: ${signature}`);
    this.name = "MalwareDetectedError";
  }
}

export interface ScanResult {
  status: "clean" | "skipped";
}

function scanEnabled(): boolean {
  if (process.env["VIRUS_SCAN_ENABLED"] === "true") return true;
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("VIRUS_SCAN_ENABLED must be true in production");
  }
  return false;
}

function streamToClamAv(buf: Buffer, host: string, port: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let output = Buffer.alloc(0);
    let settled = false;

    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      callback();
    };

    socket.setTimeout(10_000, () => finish(() => reject(new Error("ClamAV scan timed out"))));
    socket.on("error", (error) => finish(() => reject(new Error(`ClamAV scan failed: ${error.message}`))));
    socket.on("data", (chunk: Buffer) => {
      output = Buffer.concat([output, chunk]);
      const end = output.indexOf(0);
      if (end >= 0) {
        finish(() => resolve(output.subarray(0, end).toString("utf8")));
      }
    });
    socket.on("connect", () => {
      socket.write("zINSTREAM\0");
      for (let offset = 0; offset < buf.length; offset += 8192) {
        const part = buf.subarray(offset, Math.min(offset + 8192, buf.length));
        const length = Buffer.alloc(4);
        length.writeUInt32BE(part.length);
        socket.write(length);
        socket.write(part);
      }
      socket.write(Buffer.alloc(4));
    });
  });
}

/** Scan upload bytes before they are persisted. Fails closed when enabled. */
export async function scanForMalware(buf: Buffer, name: string): Promise<ScanResult> {
  if (!scanEnabled()) return { status: "skipped" };

  const host = process.env["CLAMAV_HOST"] ?? "127.0.0.1";
  const port = Number(process.env["CLAMAV_PORT"] ?? "3310");
  const reply = await streamToClamAv(buf, host, port);
  const trimmed = reply.trim();

  if (/FOUND$/i.test(trimmed)) {
    const signature = trimmed
      .replace(/^stream:\s*/i, "")
      .replace(/\s*FOUND$/i, "") || "unknown signature";
    throw new MalwareDetectedError(signature);
  }
  if (!/OK$/i.test(trimmed)) {
    throw new Error(`Unexpected ClamAV response for ${name}: ${trimmed.slice(0, 200)}`);
  }
  return { status: "clean" };
}
