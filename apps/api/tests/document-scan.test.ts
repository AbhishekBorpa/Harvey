import net from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { MalwareDetectedError, scanForMalware } from "../src/modules/documents/scan";

const original = {
  enabled: process.env["VIRUS_SCAN_ENABLED"],
  host: process.env["CLAMAV_HOST"],
  port: process.env["CLAMAV_PORT"],
  nodeEnv: process.env["NODE_ENV"],
};

afterEach(() => {
  for (const [key, value] of Object.entries({
    VIRUS_SCAN_ENABLED: original.enabled,
    CLAMAV_HOST: original.host,
    CLAMAV_PORT: original.port,
    NODE_ENV: original.nodeEnv,
  })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

async function fakeClamAv(reply: string) {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.end(Buffer.from(`${reply}\0`));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as net.AddressInfo;
  return {
    port: address.port,
    close: () => new Promise<void>((resolve) => {
      for (const socket of sockets) socket.destroy();
      server.close(() => resolve());
    }),
  };
}

describe("scanForMalware", () => {
  it("skips scanning in dev when not enabled", async () => {
    delete process.env["VIRUS_SCAN_ENABLED"];
    await expect(scanForMalware(Buffer.from("bytes"), "file.txt"))
      .resolves.toEqual({ status: "skipped" });
  });

  it("fails closed in production when scanning is not enabled", async () => {
    process.env["NODE_ENV"] = "production";
    delete process.env["VIRUS_SCAN_ENABLED"];
    await expect(scanForMalware(Buffer.from("bytes"), "file.txt"))
      .rejects.toThrow("VIRUS_SCAN_ENABLED must be true in production");
  });

  it("accepts a clean ClamAV reply", async () => {
    const server = await fakeClamAv("stream: OK");
    try {
      process.env["VIRUS_SCAN_ENABLED"] = "true";
      process.env["CLAMAV_HOST"] = "127.0.0.1";
      process.env["CLAMAV_PORT"] = String(server.port);
      await expect(scanForMalware(Buffer.from("bytes"), "file.txt"))
        .resolves.toEqual({ status: "clean" });
    } finally {
      await server.close();
    }
  });

  it("rejects infected bytes before they can be persisted", async () => {
    const server = await fakeClamAv("stream: Eicar-Test-Signature FOUND");
    try {
      process.env["VIRUS_SCAN_ENABLED"] = "true";
      process.env["CLAMAV_HOST"] = "127.0.0.1";
      process.env["CLAMAV_PORT"] = String(server.port);
      const scan = scanForMalware(Buffer.from("bytes"), "file.txt");
      await expect(scan).rejects.toBeInstanceOf(MalwareDetectedError);
      await expect(scan).rejects.toMatchObject({ signature: "Eicar-Test-Signature" });
    } finally {
      await server.close();
    }
  });

  it("fails closed when ClamAV is unreachable", async () => {
    process.env["VIRUS_SCAN_ENABLED"] = "true";
    process.env["CLAMAV_HOST"] = "127.0.0.1";
    process.env["CLAMAV_PORT"] = "1";
    await expect(scanForMalware(Buffer.from("bytes"), "file.txt"))
      .rejects.toThrow("ClamAV scan failed");
  });
});
