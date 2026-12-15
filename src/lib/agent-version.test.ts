import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  findInstalledAgentVersion,
  printAgentVersionWarning,
} from "./agent-version.js";

describe("findInstalledAgentVersion", () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "vt-agent-version-"));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  async function installAgent(dir: string, version: string): Promise<void> {
    const pkgDir = join(dir, "node_modules", "@voicethere", "agent");
    await mkdir(pkgDir, { recursive: true });
    await writeFile(
      join(pkgDir, "package.json"),
      JSON.stringify({ name: "@voicethere/agent", version }),
      "utf8",
    );
  }

  it("finds the installed version in the start directory", async () => {
    await installAgent(root, "0.55.0");
    expect(await findInstalledAgentVersion(root)).toBe("0.55.0");
  });

  it("finds the installed version in a parent directory", async () => {
    await installAgent(root, "0.56.1");
    const nested = join(root, "a", "b");
    await mkdir(nested, { recursive: true });
    expect(await findInstalledAgentVersion(nested)).toBe("0.56.1");
  });

  it("returns null when the package is not installed", async () => {
    expect(await findInstalledAgentVersion(root)).toBeNull();
  });

  it("returns null for an unreadable package.json", async () => {
    const pkgDir = join(root, "node_modules", "@voicethere", "agent");
    await mkdir(pkgDir, { recursive: true });
    await writeFile(join(pkgDir, "package.json"), "{not json", "utf8");
    expect(await findInstalledAgentVersion(root)).toBeNull();
  });
});

describe("printAgentVersionWarning", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const warning = (level: string, message: string) => ({
    agent_version_warning: {
      level,
      resolved_version: "0.55.0",
      latest_version: "0.58.0",
      required_version: null,
      message,
    },
  });

  it("prints a hint for outdated", () => {
    printAgentVersionWarning(warning("outdated", "Newer exists."));
    expect(console.error).toHaveBeenCalledWith(
      "[voicethere] Hint: Newer exists.",
    );
    expect(console.log).not.toHaveBeenCalled();
  });

  it("prints a warning for unsupported", () => {
    printAgentVersionWarning(warning("unsupported", "Too old."));
    expect(console.error).toHaveBeenCalledWith(
      "[voicethere] Warning: Too old.",
    );
  });

  it("prints nothing when the field is absent, null or malformed", () => {
    printAgentVersionWarning({});
    printAgentVersionWarning({ agent_version_warning: null });
    printAgentVersionWarning({ agent_version_warning: "text" });
    printAgentVersionWarning(warning("outdated", ""));
    printAgentVersionWarning(null);
    printAgentVersionWarning(undefined);
    expect(console.error).not.toHaveBeenCalled();
  });
});
