import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "../../lib/api.js";
import { runWhatsappCancel } from "./cancel.js";
import { runWhatsappSend, type WhatsappSendOptions } from "./send.js";

vi.mock("../../lib/config.js", () => ({
  requireCredentials: vi.fn(async () => ({
    api_key: "vth_test",
    api_base: "http://127.0.0.1:3000/api/v1",
  })),
}));

const sendWhatsappMessage = vi.fn();
const cancelWhatsappMessage = vi.fn();

vi.mock("../../lib/api.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../lib/api.js")>();
  return {
    ...actual,
    createApi: vi.fn(() => ({ sendWhatsappMessage, cancelWhatsappMessage })),
  };
});

const NOW = new Date("2026-12-08T10:00:00Z");

function base(
  overrides: Partial<WhatsappSendOptions> = {},
): WhatsappSendOptions {
  return {
    connection: "conn-1",
    to: "+4915112345678",
    template: "order_update",
    language: "en_US",
    optInSource: "api",
    optInAt: "2026-12-01T00:00:00Z",
    projectId: "proj-1",
    now: NOW,
    ...overrides,
  };
}

describe("whatsapp send", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    sendWhatsappMessage.mockResolvedValue({
      conversation_id: "conv-1",
      message_id: "msg-1",
      status: "queued",
    });
  });

  it("posts --to with the documented body", async () => {
    await runWhatsappSend(base());
    expect(sendWhatsappMessage).toHaveBeenCalledWith("proj-1", {
      connection_id: "conn-1",
      to: "+4915112345678",
      template: { name: "order_update", language: "en_US", parameters: [] },
      opt_in: { source: "api", recorded_at: "2026-12-01T00:00:00.000Z" },
    });
    expect(logSpy).toHaveBeenCalledWith(
      "WhatsApp message queued: message_id=msg-1 conversation_id=conv-1",
    );
  });

  it("sends source api on the wire when --opt-in-source is omitted", async () => {
    await runWhatsappSend(base({ optInSource: undefined }));
    expect(sendWhatsappMessage.mock.calls[0][1].opt_in.source).toBe("api");
  });

  it("posts --user-key instead of to, and defaults opt-in time to now", async () => {
    await runWhatsappSend(
      base({ to: undefined, userKey: "user-9", optInAt: undefined }),
    );
    const body = sendWhatsappMessage.mock.calls[0][1];
    expect(body.user_key).toBe("user-9");
    expect(body).not.toHaveProperty("to");
    expect(body.opt_in.recorded_at).toBe(NOW.toISOString());
  });

  it("keeps positional params in order, then named params", async () => {
    await runWhatsappSend(
      base({ param: ["Ada", "42"], paramName: ["code=A=1", "city=Berlin"] }),
    );
    expect(sendWhatsappMessage.mock.calls[0][1].template.parameters).toEqual([
      { text: "Ada" },
      { text: "42" },
      { name: "code", text: "A=1" },
      { name: "city", text: "Berlin" },
    ]);
  });

  it("passes send_at and idempotency_key through", async () => {
    sendWhatsappMessage.mockResolvedValue({
      conversation_id: "c",
      message_id: "m",
      status: "scheduled",
    });
    await runWhatsappSend(
      base({ at: "2026-12-09T09:00:00+01:00", idempotencyKey: "key-1" }),
    );
    const body = sendWhatsappMessage.mock.calls[0][1];
    expect(body.send_at).toBe("2026-12-09T08:00:00.000Z");
    expect(body.idempotency_key).toBe("key-1");
    expect(logSpy.mock.calls[0][0]).toContain("scheduled");
  });

  it("prints the response as JSON with --json", async () => {
    await runWhatsappSend(base({ json: true }));
    expect(JSON.parse(logSpy.mock.calls[0][0] as string)).toEqual({
      conversation_id: "conv-1",
      message_id: "msg-1",
      status: "queued",
    });
  });

  it.each([
    ["WA_NO_OPT_IN", 409, /no valid opt-in/],
    ["CONNECTION_NOT_ACTIVE", 409, /not active/],
    ["MESSAGE_ID_CONFLICT", 409, /idempotency key/],
    ["CONNECTION_NOT_FOUND", 404, /connection not found/i],
    ["MESSAGING_UNAVAILABLE", 503, /temporarily unavailable/],
  ])("maps %s", async (code, status, pattern) => {
    sendWhatsappMessage.mockRejectedValue(
      new ApiError(status, "raw", { error: { code, message: "raw" } }),
    );
    await expect(runWhatsappSend(base())).rejects.toThrow(pattern);
  });

  it("maps a 403 scope denial", async () => {
    sendWhatsappMessage.mockRejectedValue(
      new ApiError(403, "raw", { error: { code: "FORBIDDEN" } }),
    );
    await expect(runWhatsappSend(base())).rejects.toThrow(/not allowed/);
  });

  it("passes unknown errors through unchanged", async () => {
    sendWhatsappMessage.mockRejectedValue(
      new ApiError(500, "boom", { error: { code: "OTHER" } }),
    );
    await expect(runWhatsappSend(base())).rejects.toThrow("boom");
  });

  it.each([
    ["neither --to nor --user-key", { to: undefined }, /exactly one/],
    ["both --to and --user-key", { userKey: "u" }, /exactly one/],
    ["a bad phone number", { to: "12ab" }, /E\.164/],
    ["a too short number", { to: "+123456" }, /E\.164/],
    ["a bad opt-in source", { optInSource: "sms" }, /only accepts "api"/],
    [
      "the dashboard opt-in source",
      { optInSource: "dashboard" },
      /only accepts "api"/,
    ],
    ["a bad --at", { at: "tomorrow" }, /--at must be an ISO/],
    ["--at in the past", { at: "2026-12-08T09:00:00Z" }, /in the future/],
    ["--at past 30 days", { at: "2027-01-08T10:00:01Z" }, /30 days/],
    ["a bad --opt-in-at", { optInAt: "yesterday" }, /--opt-in-at/],
    ["a number with spaces", { to: "+49 151 1234567" }, /E\.164/],
    ["a number with dashes", { to: "+49-1511234567" }, /E\.164/],
    ["a 16 digit number", { to: "+1234567890123456" }, /E\.164/],
    ["a blank connection", { connection: "  " }, /--connection is required/],
    ["a blank template", { template: " " }, /--template is required/],
    ["an empty language", { language: "" }, /--language is required/],
    ["an empty named param text", { paramName: ["name="] }, /<name>=<text>/],
    [
      "--at without a zone",
      { at: "2026-12-09T09:00:00" },
      /--at must be an ISO/,
    ],
    [
      "an impossible --at date",
      { at: "2026-02-30T00:00:00Z" },
      /--at must be an ISO/,
    ],
    [
      "an impossible --opt-in-at date",
      { optInAt: "2026-02-30T00:00:00Z" },
      /--opt-in-at must be an ISO/,
    ],
    [
      "--opt-in-at in the future",
      { optInAt: "2026-12-08T10:05:01Z" },
      /--opt-in-at cannot be in the future/,
    ],
    ["a malformed named param", { paramName: ["novalue"] }, /<name>=<text>/],
  ])("rejects %s without a request", async (_label, overrides, pattern) => {
    await expect(
      runWhatsappSend(base(overrides as Partial<WhatsappSendOptions>)),
    ).rejects.toThrow(pattern);
    expect(sendWhatsappMessage).not.toHaveBeenCalled();
  });

  it("accepts --opt-in-at within the 5 minute clock-skew allowance", async () => {
    await runWhatsappSend(base({ optInAt: "2026-12-08T10:05:00Z" }));
    expect(sendWhatsappMessage).toHaveBeenCalledTimes(1);
  });

  it("accepts --at exactly 30 days ahead and a number without plus", async () => {
    await runWhatsappSend(
      base({ to: "4915112345678", at: "2027-01-07T10:00:00Z" }),
    );
    expect(sendWhatsappMessage).toHaveBeenCalledTimes(1);
  });
});

describe("whatsapp cancel", () => {
  let logSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    cancelWhatsappMessage.mockResolvedValue(undefined);
  });

  it("cancels by message id", async () => {
    await runWhatsappCancel({ messageId: "msg-1", projectId: "proj-1" });
    expect(cancelWhatsappMessage).toHaveBeenCalledWith("proj-1", "msg-1");
    expect(logSpy).toHaveBeenCalledWith("WhatsApp message msg-1 cancelled");
  });

  it("rejects an empty message id without a request", async () => {
    await expect(
      runWhatsappCancel({ messageId: "  ", projectId: "p" }),
    ).rejects.toThrow(/message id is required/);
    expect(cancelWhatsappMessage).not.toHaveBeenCalled();
  });

  it.each([
    ["NOT_SCHEDULED", 409, /no longer scheduled/],
    ["MESSAGE_NOT_FOUND", 404, /Message not found/],
  ])("maps %s", async (code, status, pattern) => {
    cancelWhatsappMessage.mockRejectedValue(
      new ApiError(status, "raw", { error: { code } }),
    );
    await expect(
      runWhatsappCancel({ messageId: "m", projectId: "p" }),
    ).rejects.toThrow(pattern);
  });
});
