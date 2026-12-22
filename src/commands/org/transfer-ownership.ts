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
  await api.requestOwnershipTransferCode();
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
  const code = (options.code ?? "").trim();
  if (!/^\d{6}$/.test(code)) {
    throw new Error(
      "A 6-digit code is required. Run: voicethere org transfer-ownership request-code",
    );
  }

  logStep(`Transferring organization ownership to ${normalized}`);
  const session = await requireUserCommandSession();
  const api = createUserApi(session.api_base, session.auth);
  await api.transferOwnership(normalized, code);
  console.log("Ownership transfer complete.");
}
