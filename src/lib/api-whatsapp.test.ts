import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, VoicethereApi } from "./api.js";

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

type Call = [string, RequestInit];

describe("whatsapp API client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("send posts to the conversations path and returns the 202 body", async () => {
    const responseBody = {
      conversation_id: "c",
      message_id: "m",
      status: "queued",
    };
    const fetchMock = mockFetch(202, responseBody);
    const api = new VoicethereApi("vth_test", apiBase);
    const request = {
      connection_id: "conn-1",
      to: "+4915112345678",
      template: { name: "t", language: "en_US", parameters: [{ text: "a" }] },
      opt_in: { source: "api" as const, recorded_at: "2026-12-01T00:00:00Z" },
    };
    const result = await api.sendWhatsappMessage("proj-1", request);
    const [url, init] = fetchMock.mock.calls[0] as unknown as Call;
    expect(String(url)).toBe(
      `${apiBase}/projects/proj-1/channels/whatsapp/conversations`,
    );
    expect(init.method).toBe("POST");
    expect(JSON.parse(String(init.body))).toEqual(request);
    expect(result).toEqual(responseBody);
  });

  it("send does not retry a 503", async () => {
    const fetchMock = mockFetch(503, {
      error: { code: "MESSAGING_UNAVAILABLE" },
    });
    const api = new VoicethereApi("vth_test", apiBase);
    const error = await api
      .sendWhatsappMessage("proj-1", {
        connection_id: "c",
        to: "+4915112345678",
        template: { name: "t", language: "en", parameters: [] },
        opt_in: { source: "api", recorded_at: "2026-12-01T00:00:00Z" },
      })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).code).toBe("MESSAGING_UNAVAILABLE");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["an empty 204", 204, null],
    ["a 200 with an empty object", 200, {}],
  ])(
    "cancel sends DELETE to the encoded message path and accepts %s",
    async (_label, status, body) => {
      const fetchMock = mockFetch(status, body);
      const api = new VoicethereApi("vth_test", apiBase);
      await expect(
        api.cancelWhatsappMessage("proj-1", "msg/1"),
      ).resolves.toBeUndefined();
      const [url, init] = fetchMock.mock.calls[0] as unknown as Call;
      expect(String(url)).toBe(
        `${apiBase}/projects/proj-1/channels/whatsapp/messages/msg%2F1`,
      );
      expect(init.method).toBe("DELETE");
    },
  );

  it("cancel surfaces 409 NOT_SCHEDULED", async () => {
    const fetchMock = mockFetch(409, { error: { code: "NOT_SCHEDULED" } });
    const api = new VoicethereApi("vth_test", apiBase);
    const error = await api
      .cancelWhatsappMessage("proj-1", "m")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(409);
    expect((error as ApiError).code).toBe("NOT_SCHEDULED");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
