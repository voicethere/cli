import { execFile } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import {
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const execFileAsync = promisify(execFile);
const distCli = fileURLToPath(new URL("../../../dist/cli.js", import.meta.url));

const CREATED_PROJECT = {
  id: "new-project",
  org_id: "org-1",
  name: "New",
  slug: "new",
  active_build_id: null,
  created_at: "2026-01-01T00:00:00Z",
};

// Runs the built CLI against a stub API, so the option parsing is covered too.
describe("voicethere projects create", () => {
  let tempDir: string;
  let server: Server;
  let createRequests: number;
  let apiBase: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "voicethere-projects-create-"));
    createRequests = 0;
    server = createServer((req, res) => {
      if (req.method === "POST" && req.url === "/api/v1/projects") {
        createRequests += 1;
        req.resume();
        req.on("end", () => {
          res.writeHead(201, { "content-type": "application/json" });
          res.end(JSON.stringify(CREATED_PROJECT));
        });
        return;
      }
      req.resume();
      res.writeHead(404);
      res.end();
    });
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    apiBase = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await rm(tempDir, { recursive: true, force: true });
  });

  async function create(...flags: string[]): Promise<void> {
    await execFileAsync(
      process.execPath,
      [distCli, "projects", "create", "New", ...flags],
      {
        cwd: tempDir,
        env: {
          PATH: process.env.PATH ?? "",
          HOME: tempDir,
          VOICETHERE_API_KEY: "vth_test",
          VOICETHERE_API_BASE: apiBase,
          VOICETHERE_CREDENTIALS_PATH: join(
            tempDir,
            "missing-credentials.json",
          ),
        },
      },
    );
    expect(createRequests).toBe(1);
  }

  const configPath = () => join(tempDir, ".voicethere", "config.json");

  async function writeExistingConfig(): Promise<string> {
    await mkdir(join(tempDir, ".voicethere"));
    const text = `${JSON.stringify({ version: 1, project_id: "old-project" }, null, 2)}\n`;
    await writeFile(configPath(), text);
    return text;
  }

  it("--no-link leaves an existing config unchanged", async () => {
    const before = await writeExistingConfig();
    await create("--no-link");
    expect(await readFile(configPath(), "utf8")).toBe(before);
  });

  it("--no-link creates no config in an empty folder", async () => {
    await create("--no-link");
    await expect(stat(join(tempDir, ".voicethere"))).rejects.toThrow();
  });

  it("links the new project by default", async () => {
    await writeExistingConfig();
    await create();
    const config = JSON.parse(await readFile(configPath(), "utf8"));
    expect(config.project_id).toBe("new-project");
  });

  it("creates the config in an empty folder by default", async () => {
    await create();
    const config = JSON.parse(await readFile(configPath(), "utf8"));
    expect(config.project_id).toBe("new-project");
    expect(config.project_slug).toBe("new");
  });
});
