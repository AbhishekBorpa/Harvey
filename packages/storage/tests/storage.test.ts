import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { LocalStorage } from "../src/storage";

const tempDirs: string[] = [];

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe("LocalStorage", () => {
  it("stores, reads, checks existence, and deletes objects", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "harvey-storage-"));
    tempDirs.push(root);
    const storage = new LocalStorage({ rootDir: root });

    await storage.put("doc-1/v1/test.txt", Buffer.from("hello legal"), "text/plain");
    expect(await storage.exists("doc-1/v1/test.txt")).toBe(true);
    expect((await storage.get("doc-1/v1/test.txt")).toString("utf8")).toBe("hello legal");

    await storage.delete("doc-1/v1/test.txt");
    expect(await storage.exists("doc-1/v1/test.txt")).toBe(false);
  });

  it("rejects path traversal keys outside rootDir", async () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "harvey-storage-"));
    tempDirs.push(root);
    const storage = new LocalStorage({ rootDir: root });

    await expect(storage.put("../../etc/passwd", Buffer.from("nope"))).rejects.toThrow(
      /invalid key outside root directory/,
    );
    await expect(storage.get("../secret")).rejects.toThrow(/invalid key outside root directory/);
  });
});
