import { beforeEach, describe, expect, it, vi } from "vitest";

import { runProjectsConversationDelete } from "../conversation/delete.js";
import { runVoiceUploadsDelete, runVoiceUploadsList } from "./commands.js";

const api = {
  deleteMessagingConversation: vi.fn(),
  listVoiceUploads: vi.fn(),
  deleteConversationVoiceUploads: vi.fn(),
  deleteContactVoiceUploads: vi.fn(),
  deleteVoiceUpload: vi.fn(),
  deleteUnreferencedVoiceUploads: vi.fn(),
};
const isInteractive = vi.fn();
const promptConfirmText = vi.fn();

vi.mock("../../../lib/config.js", () => ({
  requireCredentials: vi.fn(async () => ({
    api_key: "vth_test",
    api_base: "http://127.0.0.1:3000/api/v1",
  })),
}));
vi.mock("../../../lib/control-plane-auth.js", () => ({
  createApiFromCredentials: () => api,
}));
vi.mock("../../../lib/project-config.js", () => ({
  requireProjectId: vi.fn(async () => "proj-1"),
}));
vi.mock("../../../lib/prompt.js", () => ({
  isInteractive: (...a: unknown[]) => isInteractive(...a),
  promptConfirmText: (...a: unknown[]) => promptConfirmText(...a),
}));

function logged(): string {
  return vi
    .mocked(console.log)
    .mock.calls.map((c) => c.join(" "))
    .join("\n");
}

describe("messaging erasure commands", () => {
  beforeEach(() => {
    for (const fn of Object.values(api)) fn.mockReset();
    isInteractive.mockReset().mockReturnValue(false);
    promptConfirmText.mockReset().mockResolvedValue(undefined);
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  it("conversation delete refuses without --yes when not a TTY", async () => {
    await expect(
      runProjectsConversationDelete({
        conversationId: "conv-1",
        channel: "whatsapp",
      }),
    ).rejects.toThrow(/--yes/);
    expect(api.deleteMessagingConversation).not.toHaveBeenCalled();
  });

  it("conversation delete prompts on a TTY and prints the counts", async () => {
    isInteractive.mockReturnValue(true);
    api.deleteMessagingConversation.mockResolvedValue({
      deleted: true,
      voice_uploads_deleted: 2,
      voice_uploads_kept_referenced: 1,
    });
    await runProjectsConversationDelete({
      conversationId: "conv-1",
      channel: "telegram",
    });
    expect(promptConfirmText).toHaveBeenCalledOnce();
    expect(api.deleteMessagingConversation).toHaveBeenCalledWith(
      "proj-1",
      "telegram",
      "conv-1",
    );
    expect(logged()).toContain("voice uploads deleted: 2");
    expect(logged()).toContain("kept (still referenced): 1");
  });

  it("conversation delete with --yes skips the prompt; bad channel is rejected", async () => {
    api.deleteMessagingConversation.mockResolvedValue({
      deleted: true,
      voice_uploads_deleted: 0,
      voice_uploads_kept_referenced: 0,
    });
    await runProjectsConversationDelete({
      conversationId: "conv-1",
      channel: "whatsapp",
      yes: true,
      json: true,
    });
    expect(promptConfirmText).not.toHaveBeenCalled();
    expect(JSON.parse(logged()).deleted).toBe(true);
    await expect(
      runProjectsConversationDelete({
        conversationId: "c",
        channel: "sms",
        yes: true,
      }),
    ).rejects.toThrow(/whatsapp.*telegram/);
  });

  it("voice-uploads list passes the conversation filter and prints rows", async () => {
    api.listVoiceUploads.mockResolvedValue({
      uploads: [
        {
          name: "c1:a.ogg",
          connection_id: "c1",
          bytes: 10,
          created_at: "2026-12-01T00:00:00Z",
          conversation_ids: [],
        },
      ],
      truncated: false,
    });
    await runVoiceUploadsList({ conversation: "conv-1" });
    expect(api.listVoiceUploads).toHaveBeenCalledWith("proj-1", {
      connection: undefined,
      conversation: "conv-1",
    });
    expect(logged()).toContain("c1:a.ogg\t10 B");
    expect(logged()).toContain("unreferenced");
  });

  it("voice-uploads delete routes each target to its API call", async () => {
    const counts = { deleted: 1, kept_referenced: 0 };
    for (const fn of [
      api.deleteConversationVoiceUploads,
      api.deleteContactVoiceUploads,
      api.deleteVoiceUpload,
    ]) {
      fn.mockResolvedValue(counts);
    }
    await runVoiceUploadsDelete({ conversation: "conv-1", yes: true });
    expect(api.deleteConversationVoiceUploads).toHaveBeenCalledWith(
      "proj-1",
      "conv-1",
    );
    await runVoiceUploadsDelete({ contact: "ct-1", yes: true });
    expect(api.deleteContactVoiceUploads).toHaveBeenCalledWith(
      "proj-1",
      "ct-1",
    );
    await runVoiceUploadsDelete({
      objectName: "c1:a.ogg",
      force: true,
      yes: true,
    });
    expect(api.deleteVoiceUpload).toHaveBeenCalledWith("proj-1", "c1:a.ogg", {
      force: true,
    });
  });

  it("voice-uploads delete --unreferenced reports skipped_recent and truncated", async () => {
    api.deleteUnreferencedVoiceUploads.mockResolvedValue({
      deleted: 3,
      kept_referenced: 0,
      skipped_recent: 2,
      truncated: true,
    });
    await runVoiceUploadsDelete({
      unreferenced: true,
      connection: "c1",
      yes: true,
    });
    expect(api.deleteUnreferencedVoiceUploads).toHaveBeenCalledWith(
      "proj-1",
      "c1",
    );
    expect(logged()).toContain("skipped_recent: 2");
    expect(logged()).toContain("truncated");
  });

  it("voice-uploads delete validates the flag combination and the confirmation", async () => {
    await expect(runVoiceUploadsDelete({ yes: true })).rejects.toThrow(
      /exactly one/,
    );
    await expect(
      runVoiceUploadsDelete({ conversation: "a", contact: "b", yes: true }),
    ).rejects.toThrow(/exactly one/);
    await expect(
      runVoiceUploadsDelete({ unreferenced: true, yes: true }),
    ).rejects.toThrow(/--connection/);
    await expect(
      runVoiceUploadsDelete({ conversation: "a", force: true, yes: true }),
    ).rejects.toThrow(/--force/);
    await expect(runVoiceUploadsDelete({ conversation: "a" })).rejects.toThrow(
      /--yes/,
    );
    expect(api.deleteConversationVoiceUploads).not.toHaveBeenCalled();
  });
});
