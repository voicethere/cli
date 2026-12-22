import { ApiError } from "../../lib/api.js";
import { createUserApi } from "../../lib/user-api.js";
import { logStep } from "../../lib/command-log.js";
import { requireUserCommandSession } from "../../lib/user-session.js";

export interface OrgTransferOwnershipOptions {
  code?: string;
}

export async function runOrgTransferOwnershipRequestCode(): Promise<void> {
  logStep("Requesting an ownership transfer code");
  const session = await requireUserCommandSession();
  const api = createUserApi(session.api_base, session.auth);
  try {
    await api.requestOwnershipTransferCode();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      throw new Error(
        "This server does not use confirmation codes for ownership transfer. Run: voicethere org transfer-ownership <newOwnerUserId>",
      );
    }
    throw error;
  }
  console.log(
    "A 6-digit code was sent to your email. Run: voicethere org transfer-ownership <newOwnerUserId> --code <code>",
  );
}

export async function runOrgTransferOwnership(
  newOwnerUserId: string,
  options: OrgTransferOwnershipOptions = {},
): Promise<void> {
  const normalized = newOwnerUserId.trim();
  if (!normalized) {
    throw new Error("new owner user id is required");
  }
  const code = options.code?.trim();
  if (code !== undefined && !/^\d{6}$/.test(code)) {
    throw new Error(
      "The code must be 6 digits. Request one with: voicethere org transfer-ownership request-code",
    );
  }

  logStep(`Transferring organization ownership to ${normalized}`);
  const session = await requireUserCommandSession();
  const api = createUserApi(session.api_base, session.auth);
  try {
    await api.transferOwnership(normalized, code);
  } catch (error) {
    if (
      code === undefined &&
      error instanceof ApiError &&
      error.status === 400 &&
      error.field === "code"
    ) {
      error.message = `${error.message}\nThis server asks for a confirmation code. Run: voicethere org transfer-ownership request-code, then repeat with --code <code>`;
    }
    throw error;
  }
  console.log("Ownership transfer complete.");
}
