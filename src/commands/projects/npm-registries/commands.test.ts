import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  runNpmRegistriesDelete,
  runNpmRegistriesList,
  runNpmRegistriesSet,
} from "./commands.js";

const listNpmRegistries = vi.fn();
const putNpmRegistry = vi.fn();
const deleteNpmRegistry = vi.fn();
const requireCredentials = vi.fn();
const requireProjectId = vi.fn();

vi.mock("../../../lib/api.js", () => ({
  createApi: vi.fn(() => ({
    listNpmRegistries,
    putNpmRegistry,
    deleteNpmRegistry,
  })),
}));
vi.mock("../../../lib/config.js", () => ({
  requireCredentials: (...args: unknown[]) => requireCredentials(...args),
}));
vi.mock("../../../lib/project-config.js", () => ({
  requireProjectId: (...args: unknown[]) => requireProjectId(...args),
}));

describe("projects npm-registries commands", () => {
  let out: string[];
  beforeEach(() => {
    for (const m of [
      listNpmRegistries,
      putNpmRegistry,
      deleteNpmRegistry,
      requireCredentials,
      requireProjectId,
    ]) {
      m.mockReset();
    }
    out = [];
    vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => {
      out.push(a.join(" "));
    });
    requireCredentials.mockResolvedValue({
      api_key: "vth_test",
      api_base: "https://api.example.test/api/v1",
    });
    requireProjectId.mockResolvedValue("proj-1");
  });

  it("set sends every option under the API's field names", async () => {
    putNpmRegistry.mockResolvedValue({});
    await runNpmRegistriesSet({
      scope: "@acme",
      url: "https://npm.pkg.github.com/",
      extraHost: ["pkg-npm.githubusercontent.com", "cdn.example.com"],
      tokenSecret: "ACME_NPM_TOKEN",
    });
    expect(putNpmRegistry).toHaveBeenCalledWith("proj-1", "@acme", {
      registryUrl: "https://npm.pkg.github.com/",
      extraHosts: ["pkg-npm.githubusercontent.com", "cdn.example.com"],
      tokenSecretName: "ACME_NPM_TOKEN",
    });
  });

  it("set without optional flags sends only registryUrl", async () => {
    putNpmRegistry.mockResolvedValue({});
    await runNpmRegistriesSet({ scope: "@acme", url: "https://r.example.com" });
    expect(putNpmRegistry).toHaveBeenCalledWith("proj-1", "@acme", {
      registryUrl: "https://r.example.com",
    });
  });

  it("set --json prints the saved mapping", async () => {
    const saved = {
      scope: "@acme",
      registryUrl: "https://r.example.com/",
      extraHosts: [],
      tokenSecretName: null,
      updatedAt: "2026-12-06T00:00:00Z",
    };
    putNpmRegistry.mockResolvedValue(saved);
    await runNpmRegistriesSet({
      scope: "@acme",
      url: "https://r.example.com",
      json: true,
    });
    expect(JSON.parse(out.join("\n"))).toEqual(saved);
  });

  it("rejects bad scopes, reserved scopes and non-https URLs before any request", async () => {
    for (const scope of [
      "acme",
      "@Acme",
      "@voicethere",
      "@node-webrtc-rust",
      "@jsr",
    ]) {
      await expect(
        runNpmRegistriesSet({ scope, url: "https://r.example.com" }),
      ).rejects.toThrow(/scope/);
    }
    await expect(
      runNpmRegistriesSet({ scope: "@acme", url: "http://r.example.com" }),
    ).rejects.toThrow("https://");
    await expect(runNpmRegistriesSet({ scope: "@acme" })).rejects.toThrow(
      "--url",
    );
    expect(putNpmRegistry).not.toHaveBeenCalled();
    expect(requireCredentials).not.toHaveBeenCalled();
  });

  it("list prints every field of every mapping", async () => {
    const entry = {
      scope: "@acme",
      registryUrl: "https://npm.pkg.github.com/",
      extraHosts: ["a.example.com", "b.example.com"],
      tokenSecretName: "ACME_NPM_TOKEN",
      updatedAt: "2026-12-06T10:00:00Z",
    };
    const bare = {
      scope: "@beta",
      registryUrl: "https://r.example.com/",
      extraHosts: [],
      tokenSecretName: null,
      updatedAt: "2026-12-06T11:00:00Z",
    };
    listNpmRegistries.mockResolvedValue({ registries: [entry, bare] });
    await runNpmRegistriesList({});
    const text = out.join("\n");
    for (const [key, value] of Object.entries(entry)) {
      const shown = Array.isArray(value) ? value.join(",") : String(value);
      expect(text, key).toContain(shown);
    }
    expect(Object.keys(entry).sort()).toEqual(Object.keys(bare).sort());
    const bareLine = out.find((l) => l.startsWith("@beta")) ?? "";
    expect(bareLine.split("\t")).toEqual([
      "@beta",
      "https://r.example.com/",
      "none",
      "none",
      "2026-12-06T11:00:00Z",
    ]);
  });

  it("list --json prints the response and empty list says so", async () => {
    const resp = { registries: [] };
    listNpmRegistries.mockResolvedValue(resp);
    await runNpmRegistriesList({ json: true });
    expect(JSON.parse(out.join("\n"))).toEqual(resp);
    out.length = 0;
    await runNpmRegistriesList({});
    expect(out).toEqual(["No npm registry mappings."]);
  });

  it("delete calls the API with the scope", async () => {
    deleteNpmRegistry.mockResolvedValue(undefined);
    await runNpmRegistriesDelete({ scope: "@acme" });
    expect(deleteNpmRegistry).toHaveBeenCalledWith("proj-1", "@acme");
    expect(out.join("\n")).toContain("Deleted npm registry mapping @acme");
  });

  it("passes API errors through", async () => {
    putNpmRegistry.mockRejectedValue(new Error("reserved scope"));
    await expect(
      runNpmRegistriesSet({ scope: "@acme", url: "https://r.example.com" }),
    ).rejects.toThrow("reserved scope");
    listNpmRegistries.mockRejectedValue(new Error("forbidden"));
    await expect(runNpmRegistriesList({})).rejects.toThrow("forbidden");
  });
});
