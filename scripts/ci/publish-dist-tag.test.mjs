import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { chooseTag, currentLatestFromNpm } from "./publish-dist-tag.mjs";

describe("chooseTag", () => {
  it("greater than current latest -> latest", () => {
    expect(chooseTag("0.25.2", "0.25.1")).toBe("latest");
    expect(chooseTag("0.26.0", "0.25.9")).toBe("latest");
    expect(chooseTag("1.0.0", "0.99.99")).toBe("latest");
    expect(chooseTag("0.25.10", "0.25.9")).toBe("latest");
  });

  it("equal to current latest -> backport", () => {
    expect(chooseTag("0.25.1", "0.25.1")).toBe("backport");
  });

  it("lower than current latest -> backport", () => {
    expect(chooseTag("0.25.0", "0.25.1")).toBe("backport");
    expect(chooseTag("0.9.0", "0.25.1")).toBe("backport");
  });

  it("no current latest -> latest", () => {
    expect(chooseTag("0.25.0", "")).toBe("latest");
    expect(chooseTag("0.25.0", undefined)).toBe("latest");
    expect(chooseTag("0.25.0", "  ")).toBe("latest");
  });

  it("prerelease -> next, never latest", () => {
    expect(chooseTag("0.26.0-rc.1", "0.25.1")).toBe("next");
    expect(chooseTag("1.0.0-beta.2", "")).toBe("next");
  });

  it("rejects a non-semver version", () => {
    expect(() => chooseTag("latest", "0.25.1")).toThrow();
  });

  it("cli prints the tag", () => {
    const out = execFileSync("node", ["scripts/ci/publish-dist-tag.mjs", "0.25.0", "0.25.1"], {
      encoding: "utf8",
    });
    expect(out).toBe("backport\n");
  });
});

describe("currentLatestFromNpm", () => {
  const failing = (stderr) => () => {
    throw Object.assign(new Error("Command failed"), { status: 1, stderr });
  };

  it("E404 means never published: empty, so the tag is latest", () => {
    const cur = currentLatestFromNpm("@x/y", failing("npm error code E404\nnpm error 404 Not Found"));
    expect(cur).toBe("");
    expect(chooseTag("0.1.0", cur)).toBe("latest");
  });

  it("any other failure propagates instead of counting as absent", () => {
    expect(() => currentLatestFromNpm("@x/y", failing("npm error code ETIMEDOUT\nmore"))).toThrow(
      /status 1.*ETIMEDOUT/,
    );
  });

  it("returns the trimmed latest version", () => {
    expect(currentLatestFromNpm("@x/y", () => "0.25.1\n")).toBe("0.25.1");
  });
});
