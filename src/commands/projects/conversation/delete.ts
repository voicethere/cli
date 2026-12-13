import { type MessagingChannel } from "../../../lib/api.js";
import { logStep } from "../../../lib/command-log.js";
import { requireCredentials } from "../../../lib/config.js";
import { confirmDestructive } from "../../../lib/confirm.js";
import { createApiFromCredentials } from "../../../lib/control-plane-auth.js";
import { requireProjectId } from "../../../lib/project-config.js";

export interface ProjectsConversationDeleteOptions {
  projectId?: string;
  conversationId: string;
  channel: string;
  yes?: boolean;
  json?: boolean;
}

export function parseMessagingChannel(value: string): MessagingChannel {
  if (value === "whatsapp" || value === "telegram") return value;
  throw new Error(
    `--channel must be "whatsapp" or "telegram" (got "${value}")`,
  );
}

export async function runProjectsConversationDelete(
  options: ProjectsConversationDeleteOptions,
): Promise<void> {
  const conversationId = options.conversationId.trim();
  if (!conversationId) throw new Error("A conversation id is required");
  const channel = parseMessagingChannel(options.channel);
  const projectId = options.projectId?.trim() || (await requireProjectId());

  await confirmDestructive(
    `delete ${channel} conversation ${conversationId} with its messages and stored media`,
    options,
  );

  logStep(`Deleting ${channel} conversation ${conversationId}`);
  const credentials = await requireCredentials();
  const api = createApiFromCredentials(credentials);
  const result = await api.deleteMessagingConversation(
    projectId,
    channel,
    conversationId,
  );

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  console.log(`Deleted ${channel} conversation ${conversationId}`);
  console.log(`  voice uploads deleted: ${result.voice_uploads_deleted}`);
  console.log(
    `  voice uploads kept (still referenced): ${result.voice_uploads_kept_referenced}`,
  );
}
