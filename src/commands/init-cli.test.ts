import { execFileSync } from "node:child_process";
import { access, chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const distCli = fileURLToPath(new URL("../../dist/cli.js", import.meta.url));

// Runs the built CLI with a fake `npm` first on PATH, so the option parsing is covered too.
describe.skipIf(process.platform === "win32")("voicethere init", () => {
  let tempDir: string;
  let npmMarker: string;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "voicethere-init-cli-"));
    npmMarker = join(tempDir, "npm-called");
    const binDir = join(tempDir, "bin");
    await mkdir(binDir);
    await writeFile(
      join(binDir, "npm"),
      '#!/bin/sh\necho "$@" > "$NPM_MARKER"\n',
    );
    await chmod(join(binDir, "npm"), 0o755);
  });

  afterEach(async () => {
    await rm(tempDir, { recursive: true, force: true });
  });

  function init(...flags: string[]): void {
    execFileSync(
      process.execPath,
      [distCli, "init", join(tempDir, "app"), "--local-only", ...flags],
      {
        stdio: "pipe",
        env: {
          ...process.env,
          NPM_MARKER: npmMarker,
          PATH: `${join(tempDir, "bin")}${delimiter}${process.env.PATH ?? ""}`,
        },
      },
    );
  }

  it("runs npm install by default", async () => {
    init();
    await expect(access(npmMarker)).resolves.toBeUndefined();
  });

  it("does not call npm with --no-install", async () => {
    init("--no-install");
    await expect(
      access(join(tempDir, "app", "package.json")),
    ).resolves.toBeUndefined();
    await expect(access(npmMarker)).rejects.toThrow();
  });
});
