import { execFile } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const distCli = fileURLToPath(new URL("../../../dist/cli.js", import.meta.url));

type Recorded = { method?: string; url?: string; body: string };

// Runs the built CLI against a stub API, so the argument parsing is covered too.
describe("voicethere org transfer-ownership", () => {
  let tempDir: string;
  let server: Server;
  let requests: Recorded[];
  let credentialsPath: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "voicethere-org-transfer-"));
    requests = [];
    server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => {
        requests.push({
          method: req.method,
          url: req.url,
          body: Buffer.concat(chunks).toString("utf8"),
        });
        const ok =
          req.method === "POST" &&
          (req.url === "/api/v1/org/transfer-ownership/request-code" ||
            req.url === "/api/v1/org/transfer-ownership");
        res.writeHead(ok ? 200 : 404, { "content-type": "application/json" });
        res.end(ok ? JSON.stringify({ ok: true }) : "{}");
      });
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
    credentialsPath = join(tempDir, "credentials.json");
    await writeFile(
      credentialsPath,
      JSON.stringify({ api_base: apiBase, user_api_key: "vthu_test" }),
    );
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(tempDir, { recursive: true, force: true });
  });

  async function run(...args: string[]): Promise<void> {
    await execFileAsync(
      process.execPath,
      [distCli, "org", "transfer-ownership", ...args],
      {
        cwd: tempDir,
        env: {
          PATH: process.env.PATH ?? "",
          HOME: tempDir,
          VOICETHERE_CREDENTIALS_PATH: credentialsPath,
        },
      },
    );
  }

  it("request-code goes to the subcommand, not the transfer", async () => {
    await run("request-code");
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.url).toBe(
      "/api/v1/org/transfer-ownership/request-code",
    );
  });

  it("transfer posts id and code", async () => {
    await run("user-2", "--code", "123456");
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.url).toBe("/api/v1/org/transfer-ownership");
    expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
      new_owner_user_id: "user-2",
      code: "123456",
    });
  });

  it("no user id fails before any request", async () => {
    await expect(run()).rejects.toMatchObject({
      stderr: expect.stringContaining(
        "missing required argument 'newOwnerUserId'",
      ),
    });
    expect(requests).toHaveLength(0);
  });

  it("no code posts the transfer without a code", async () => {
    await run("user-2");
    expect(requests).toHaveLength(1);
    expect(requests[0]?.method).toBe("POST");
    expect(requests[0]?.url).toBe("/api/v1/org/transfer-ownership");
    expect(JSON.parse(requests[0]?.body ?? "")).toEqual({
      new_owner_user_id: "user-2",
    });
  });
});
