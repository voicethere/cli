import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import { resolveWorkspaceFilePath } from "./workspace-files.js";

describe("resolveWorkspaceFilePath", () => {
  const root = resolve("/tmp/project-root");

  it("joins a normal relative path", () => {
    expect(resolveWorkspaceFilePath(root, "src/a.ts")).toBe(
      join(root, "src", "a.ts"),
    );
  });

  it("allows segments that merely start with dots", () => {
    expect(resolveWorkspaceFilePath(root, "src/..foo/a.ts")).toBe(
      join(root, "src", "..foo", "a.ts"),
    );
  });

  it.each([
    ["../a.ts"],
    ["src/../../a.ts"],
    ["..\\a.ts"],
    ["/etc/a.ts"],
    ["C:\\a.ts"],
    [""],
    ["a\0b.ts"],
  ])("refuses %j as outside the project folder", (p) => {
    expect(() => resolveWorkspaceFilePath(root, p)).toThrow(
      /Refusing to write/,
    );
  });

  it.each([[".git/hooks/x"], ["sub/.GIT/x"], [".voicethere/config.json"]])(
    "refuses reserved folder %j",
    (p) => {
      expect(() => resolveWorkspaceFilePath(root, p)).toThrow(
        /reserved folder/,
      );
    },
  );
});
