import { logStep } from "../../lib/command-log.js";
import { requireCredentials } from "../../lib/config.js";
import { createApiFromCredentials } from "../../lib/control-plane-auth.js";
import { requireProjectId } from "../../lib/project-config.js";
import { mapWhatsappError } from "./errors.js";

export type WhatsappCancelOptions = {
  messageId: string;
  projectId?: string;
};

export async function runWhatsappCancel(
  options: WhatsappCancelOptions,
): Promise<void> {
  const messageId = options.messageId?.trim();
  if (!messageId) {
    throw new Error("A message id is required");
  }
  const projectId = options.projectId?.trim() || (await requireProjectId());
  logStep(`Cancelling WhatsApp message ${messageId}`);

  const credentials = await requireCredentials();
  const api = createApiFromCredentials(credentials);
  try {
    await api.cancelWhatsappMessage(projectId, messageId);
  } catch (error) {
    throw mapWhatsappError(error);
  }
  console.log(`WhatsApp message ${messageId} cancelled`);
}
