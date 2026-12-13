import { type VoiceUploadCounts } from "../../../lib/api.js";
import { logStep } from "../../../lib/command-log.js";
import { requireCredentials } from "../../../lib/config.js";
import { confirmDestructive } from "../../../lib/confirm.js";
import { createApiFromCredentials } from "../../../lib/control-plane-auth.js";
import { requireProjectId } from "../../../lib/project-config.js";

export interface VoiceUploadsListOptions {
  projectId?: string;
  conversation?: string;
  connection?: string;
  json?: boolean;
}

export async function runVoiceUploadsList(
  options: VoiceUploadsListOptions = {},
): Promise<void> {
  const projectId = options.projectId?.trim() || (await requireProjectId());
  const conversation = options.conversation?.trim() || undefined;
  const connection = options.connection?.trim() || undefined;

  logStep("Listing Telegram voice uploads");
  const credentials = await requireCredentials();
  const api = createApiFromCredentials(credentials);
  const result = await api.listVoiceUploads(projectId, {
    connection,
    conversation,
  });

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  for (const upload of result.uploads) {
    const bytes = upload.bytes === null ? "—" : `${upload.bytes} B`;
    const refs = upload.conversation_ids.length
      ? upload.conversation_ids.join(",")
      : "unreferenced";
    console.log(
      `${upload.name}\t${bytes}\t${upload.created_at ?? "—"}\t${refs}`,
    );
  }
  if (result.truncated) {
    console.log("");
    console.log("More uploads exist than were listed.");
  }
}

export interface VoiceUploadsDeleteOptions {
  projectId?: string;
  objectName?: string;
  conversation?: string;
  contact?: string;
  unreferenced?: boolean;
  connection?: string;
  force?: boolean;
  yes?: boolean;
  json?: boolean;
}

function printCounts(counts: VoiceUploadCounts): void {
  console.log(`  deleted: ${counts.deleted}`);
  console.log(`  kept (still referenced): ${counts.kept_referenced}`);
  if (counts.skipped_recent !== undefined) {
    console.log(`  skipped_recent: ${counts.skipped_recent}`);
  }
  if (counts.truncated) {
    console.log("  truncated: more unreferenced uploads may exist, run again");
  }
}

export async function runVoiceUploadsDelete(
  options: VoiceUploadsDeleteOptions,
): Promise<void> {
  const objectName = options.objectName?.trim() || undefined;
  const conversation = options.conversation?.trim() || undefined;
  const contact = options.contact?.trim() || undefined;
  const connection = options.connection?.trim() || undefined;

  const targets = [
    objectName,
    conversation,
    contact,
    options.unreferenced ? "unreferenced" : undefined,
  ].filter(Boolean);
  if (targets.length !== 1) {
    throw new Error(
      "Specify exactly one of <objectName>, --conversation <id>, --contact <id> or --unreferenced --connection <id>",
    );
  }
  if (options.unreferenced && !connection) {
    throw new Error("--unreferenced requires --connection <id>");
  }
  if (connection && !options.unreferenced) {
    throw new Error("--connection is only used with --unreferenced");
  }
  if (options.force && !objectName) {
    throw new Error("--force applies only to deleting one <objectName>");
  }

  const projectId = options.projectId?.trim() || (await requireProjectId());

  let what: string;
  if (objectName) {
    what = `delete voice upload ${objectName}${options.force ? " and clear the messages that reference it" : ""}`;
  } else if (conversation) {
    what = `delete the voice uploads of conversation ${conversation}`;
  } else if (contact) {
    what = `delete the voice uploads of contact ${contact}`;
  } else {
    what = `delete the unreferenced voice uploads of connection ${connection}`;
  }
  await confirmDestructive(what, options);

  logStep(what[0]!.toUpperCase() + what.slice(1));
  const credentials = await requireCredentials();
  const api = createApiFromCredentials(credentials);

  let counts: VoiceUploadCounts;
  if (objectName) {
    counts = await api.deleteVoiceUpload(projectId, objectName, {
      force: options.force,
    });
  } else if (conversation) {
    counts = await api.deleteConversationVoiceUploads(projectId, conversation);
  } else if (contact) {
    counts = await api.deleteContactVoiceUploads(projectId, contact);
  } else {
    counts = await api.deleteUnreferencedVoiceUploads(projectId, connection!);
  }

  if (options.json) {
    console.log(JSON.stringify(counts, null, 2));
    return;
  }
  console.log("Voice upload delete finished");
  printCounts(counts);
}
