import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  runOrgTransferOwnership,
  runOrgTransferOwnershipRequestCode,
} from "./transfer-ownership.js";

const requestOwnershipTransferCode = vi.fn();
const transferOwnership = vi.fn();
const requireUserCommandSession = vi.fn();

vi.mock("../../lib/user-api.js", () => ({
  createUserApi: vi.fn(() => ({
    requestOwnershipTransferCode,
    transferOwnership,
  })),
}));

vi.mock("../../lib/user-session.js", () => ({
  requireUserCommandSession: (...args: unknown[]) =>
    requireUserCommandSession(...args),
}));

const CODE_REQUIRED =
  "A 6-digit code is required. Run: voicethere org transfer-ownership request-code";

describe("org transfer-ownership", () => {
  beforeEach(() => {
    requestOwnershipTransferCode.mockReset();
    transferOwnership.mockReset();
    requireUserCommandSession.mockReset();
    vi.spyOn(console, "log").mockImplementation(() => {});
    requireUserCommandSession.mockResolvedValue({
      api_base: "https://app.voicethere.dev/api/v1",
      auth: { kind: "user_api_key", token: "vthu_test" },
    });
  });

  it("request-code calls the route once", async () => {
    await runOrgTransferOwnershipRequestCode();
    expect(requestOwnershipTransferCode).toHaveBeenCalledTimes(1);
    expect(transferOwnership).not.toHaveBeenCalled();
  });

  it("rejects a missing code without any request", async () => {
    await expect(runOrgTransferOwnership("user-2", {})).rejects.toThrow(
      CODE_REQUIRED,
    );
    expect(requireUserCommandSession).not.toHaveBeenCalled();
    expect(transferOwnership).not.toHaveBeenCalled();
  });

  it("rejects a 5-digit code without any request", async () => {
    await expect(
      runOrgTransferOwnership("user-2", { code: "12345" }),
    ).rejects.toThrow(CODE_REQUIRED);
    expect(transferOwnership).not.toHaveBeenCalled();
  });

  it("posts the user id and code", async () => {
    await runOrgTransferOwnership("user-2", { code: "123456" });
    expect(transferOwnership).toHaveBeenCalledWith("user-2", "123456");
  });
});
