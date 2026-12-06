import { afterEach, describe, expect, it, vi } from "vitest";
import { VoicethereApi } from "./api.js";

const apiBase = "https://api.example.test/api/v1";

function mockFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(
    async () =>
      new Response(status === 204 ? null : JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("npm registries API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("URL-encodes the scope in the path and sends the JSON body", async () => {
    const fetchMock = mockFetch(201, { scope: "@acme" });
    const api = new VoicethereApi("vth_test", apiBase);
    await api.putNpmRegistry("proj-1", "@acme", {
      registryUrl: "https://r.example.com/",
    });
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(String(url)).toBe(
      `${apiBase}/projects/proj-1/npm-registries/%40acme`,
    );
    expect(init.method).toBe("PUT");
    expect(JSON.parse(String(init.body))).toEqual({
      registryUrl: "https://r.example.com/",
    });
  });

  it("delete uses the encoded scope path", async () => {
    const fetchMock = mockFetch(204, null);
    const api = new VoicethereApi("vth_test", apiBase);
    await api.deleteNpmRegistry("proj-1", "@acme");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect(String(url)).toBe(
      `${apiBase}/projects/proj-1/npm-registries/%40acme`,
    );
    expect(init.method).toBe("DELETE");
  });
});
