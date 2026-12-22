import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../lib/api.js";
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

const CODE_INVALID =
  "The code must be 6 digits. Request one with: voicethere org transfer-ownership request-code";
const HINT = "voicethere org transfer-ownership request-code";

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

  it("sends no code when none is given", async () => {
    await runOrgTransferOwnership("user-2", {});
    expect(transferOwnership).toHaveBeenCalledTimes(1);
    expect(transferOwnership).toHaveBeenCalledWith("user-2", undefined);
  });

  it("rejects a 5-digit code without any request", async () => {
    await expect(
      runOrgTransferOwnership("user-2", { code: "12345" }),
    ).rejects.toThrow(CODE_INVALID);
    expect(transferOwnership).not.toHaveBeenCalled();
  });

  it("posts the user id and code", async () => {
    await runOrgTransferOwnership("user-2", { code: "123456" });
    expect(transferOwnership).toHaveBeenCalledWith("user-2", "123456");
  });

  it("a 400 without a code adds the request-code hint", async () => {
    const original = new ApiError(400, "code is required", {
      error: {
        code: "BAD_REQUEST",
        field: "code",
        request_id: "req-1",
        error_id: "err-1",
      },
    });
    transferOwnership.mockRejectedValue(original);
    const error = await runOrgTransferOwnership("user-2", {}).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toBe(
      "code is required\nThis server asks for a confirmation code. Run: voicethere org transfer-ownership request-code, then repeat with --code <code>",
    );
    expect((error as ApiError).requestId).toBe("req-1");
    expect((error as ApiError).errorId).toBe("err-1");
  });

  it("a 400 about the user id gets no code hint", async () => {
    transferOwnership.mockRejectedValue(
      new ApiError(400, "Invalid UUID", {
        error: { code: "VALIDATION_ERROR", field: "new_owner_user_id" },
      }),
    );
    const error = await runOrgTransferOwnership("user-2", {}).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toBe("Invalid UUID");
  });

  it("a 400 from a server without the code step gets no code hint", async () => {
    transferOwnership.mockRejectedValue(
      new ApiError(400, "Invalid request", {
        error: { code: "VALIDATION_ERROR" },
      }),
    );
    const error = await runOrgTransferOwnership("user-2", {}).catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toBe("Invalid request");
  });

  it("a 400 with a code is rethrown unchanged", async () => {
    transferOwnership.mockRejectedValue(new ApiError(400, "invalid code"));
    const error = await runOrgTransferOwnership("user-2", {
      code: "123456",
    }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toBe("invalid code");
  });

  it("a non-400 failure is rethrown unchanged", async () => {
    transferOwnership.mockRejectedValue(new ApiError(500, "boom"));
    const error = await runOrgTransferOwnership("user-2", {}).catch(
      (e: unknown) => e,
    );
    expect((error as Error).message).toBe("boom");
    expect((error as Error).message).not.toContain(HINT);
  });

  it("request-code non-404 failure is rethrown unchanged", async () => {
    requestOwnershipTransferCode.mockRejectedValue(new ApiError(500, "boom"));
    const error = await runOrgTransferOwnershipRequestCode().catch(
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect((error as Error).message).toBe("boom");
  });

  it("request-code on a server without the route says so", async () => {
    requestOwnershipTransferCode.mockRejectedValue(
      new ApiError(404, "not found"),
    );
    await expect(runOrgTransferOwnershipRequestCode()).rejects.toThrow(
      "This server does not use confirmation codes for ownership transfer. Run: voicethere org transfer-ownership <newOwnerUserId>",
    );
  });
});
