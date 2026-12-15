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
    [".. /a.ts"],
    ["/etc/a.ts"],
    ["C:\\a.ts"],
    [""],
    ["a\0b.ts"],
  ])("refuses %j as outside the project folder", (p) => {
    expect(() => resolveWorkspaceFilePath(root, p)).toThrow(
      /outside the project folder/,
    );
  });

  it.each([
    [".git/hooks/x"],
    ["sub/.GIT/x"],
    [".voicethere/config.json"],
    [".git./x"],
    [".git /x"],
    [".git::$INDEX_ALLOCATION/x"],
    ["git~1/x"],
  ])("refuses reserved name %j", (p) => {
    expect(() => resolveWorkspaceFilePath(root, p)).toThrow(/reserved name/);
  });

  it("escapes control characters in the message", () => {
    expect(() => resolveWorkspaceFilePath(root, "../a\u001b.ts")).toThrow(
      'Refusing to write "../a\\u001b.ts"',
    );
  });
});
