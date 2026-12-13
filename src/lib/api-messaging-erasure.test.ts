import { afterEach, describe, expect, it, vi } from "vitest";
import { VoicethereApi } from "./api.js";

const apiBase = "https://api.example.test/api/v1";

function mockFetch(body: unknown) {
  const fetchMock = vi.fn(
    async () =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

type Call = [string, RequestInit];

function lastCall(fetchMock: ReturnType<typeof mockFetch>): Call {
  return fetchMock.mock.calls[0] as unknown as Call;
}

describe("messaging erasure API client", () => {
  afterEach(() => vi.unstubAllGlobals());
  const api = () => new VoicethereApi("vth_test", apiBase);

  it("deletes a conversation on the channel path", async () => {
    const body = {
      deleted: true,
      voice_uploads_deleted: 1,
      voice_uploads_kept_referenced: 0,
    };
    const fetchMock = mockFetch(body);
    const result = await api().deleteMessagingConversation(
      "proj-1",
      "telegram",
      "conv-1",
    );
    const [url, init] = lastCall(fetchMock);
    expect(String(url)).toBe(
      `${apiBase}/projects/proj-1/channels/telegram/conversations/conv-1`,
    );
    expect(init.method).toBe("DELETE");
    expect(result).toEqual(body);
  });

  it("lists voice uploads with filters", async () => {
    const fetchMock = mockFetch({ uploads: [], truncated: false });
    await api().listVoiceUploads("proj-1", {
      connection: "c1",
      conversation: "v1",
    });
    const [url, init] = lastCall(fetchMock);
    expect(String(url)).toBe(
      `${apiBase}/projects/proj-1/channels/telegram/voice-uploads?connection=c1&conversation=v1`,
    );
    expect(init.method).toBe("GET");
  });

  it("deletes per conversation and per contact", async () => {
    const counts = { deleted: 2, kept_referenced: 1 };
    let fetchMock = mockFetch(counts);
    await api().deleteConversationVoiceUploads("proj-1", "conv-1");
    expect(String(lastCall(fetchMock)[0])).toBe(
      `${apiBase}/projects/proj-1/channels/telegram/conversations/conv-1/voice-uploads`,
    );
    expect(lastCall(fetchMock)[1].method).toBe("DELETE");
    fetchMock = mockFetch(counts);
    await api().deleteContactVoiceUploads("proj-1", "contact-1");
    expect(String(lastCall(fetchMock)[0])).toBe(
      `${apiBase}/projects/proj-1/contacts/contact-1/voice-uploads`,
    );
  });

  it("deletes one object, encoding the name, with force", async () => {
    const fetchMock = mockFetch({ deleted: 1, kept_referenced: 0 });
    await api().deleteVoiceUpload("proj-1", "abc:file.ogg", { force: true });
    expect(String(lastCall(fetchMock)[0])).toBe(
      `${apiBase}/projects/proj-1/channels/telegram/voice-uploads/abc%3Afile.ogg?force=true`,
    );
  });

  it("deletes unreferenced uploads of a connection", async () => {
    const fetchMock = mockFetch({
      deleted: 3,
      kept_referenced: 0,
      skipped_recent: 2,
    });
    const result = await api().deleteUnreferencedVoiceUploads("proj-1", "c1");
    expect(String(lastCall(fetchMock)[0])).toBe(
      `${apiBase}/projects/proj-1/channels/telegram/voice-uploads?unreferenced=true&connection=c1`,
    );
    expect(result.skipped_recent).toBe(2);
  });
});
