import type { WhatsappSendRequest } from "../../lib/api.js";
import { logStep } from "../../lib/command-log.js";
import { requireCredentials } from "../../lib/config.js";
import { createApiFromCredentials } from "../../lib/control-plane-auth.js";
import { requireProjectId } from "../../lib/project-config.js";
import { mapWhatsappError } from "./errors.js";

export const WHATSAPP_OPT_IN_SOURCES = ["api"] as const;
export type WhatsappOptInSource = (typeof WHATSAPP_OPT_IN_SOURCES)[number];

const PHONE_PATTERN = /^\+?[0-9]{7,15}$/;
const ISO_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const OPT_IN_SKEW_MS = 5 * 60 * 1000;
const MAX_SCHEDULE_AHEAD_MS = 30 * 24 * 60 * 60 * 1000;

export type WhatsappSendOptions = {
  connection: string;
  to?: string;
  userKey?: string;
  template: string;
  language: string;
  /** Positional template parameters, in order. */
  param?: string[];
  /** Named template parameters as `name=text`. */
  paramName?: string[];
  /** Defaults to `api`, the only source an API-key caller can record. */
  optInSource?: string;
  optInAt?: string;
  at?: string;
  idempotencyKey?: string;
  projectId?: string;
  json?: boolean;
  /** Test hook. */
  now?: Date;
};

function parseIso(value: string, flag: string): Date {
  const trimmed = value.trim();
  const fail = () =>
    new Error(
      `${flag} must be an ISO 8601 timestamp with a time zone, for example 2026-12-24T09:00:00Z`,
    );
  const date = new Date(trimmed);
  if (!ISO_PATTERN.test(trimmed) || Number.isNaN(date.getTime())) {
    throw fail();
  }
  // Reject impossible dates such as 2026-02-30: the parser rolls them over.
  const [y, m, d] = trimmed.slice(0, 10).split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (
    probe.getUTCFullYear() !== y ||
    probe.getUTCMonth() !== m - 1 ||
    probe.getUTCDate() !== d
  ) {
    throw fail();
  }
  return date;
}

function parseNamedParam(raw: string): { name: string; text: string } {
  const index = raw.indexOf("=");
  const name = index > 0 ? raw.slice(0, index).trim() : "";
  const text = index > 0 ? raw.slice(index + 1) : "";
  if (!name || !text) {
    throw new Error(`--param-name must look like <name>=<text>, got: ${raw}`);
  }
  return { name, text };
}

/** Validate input and build the request body. Throws before any request is made. */
export function buildWhatsappSendBody(
  options: WhatsappSendOptions,
): WhatsappSendRequest {
  const now = options.now ?? new Date();
  const connection = options.connection?.trim();
  if (!connection) {
    throw new Error("--connection is required");
  }

  const to = options.to?.trim();
  const userKey = options.userKey?.trim();
  if ((to && userKey) || (!to && !userKey)) {
    throw new Error("Pass exactly one of --to or --user-key");
  }
  if (to && !PHONE_PATTERN.test(to)) {
    throw new Error(
      `--to must be a phone number in E.164 format, for example +4915112345678, got: ${to}`,
    );
  }

  const template = options.template?.trim();
  const language = options.language?.trim();
  if (!template) {
    throw new Error("--template is required");
  }
  if (!language) {
    throw new Error("--language is required");
  }

  const optInSource = options.optInSource ?? "api";
  if (!(WHATSAPP_OPT_IN_SOURCES as readonly string[]).includes(optInSource)) {
    throw new Error(
      `--opt-in-source only accepts "api": the CLI authenticates with an API key and can only record API opt-ins (got: ${optInSource})`,
    );
  }
  const optInAt = options.optInAt
    ? parseIso(options.optInAt, "--opt-in-at")
    : now;
  if (optInAt.getTime() - now.getTime() > OPT_IN_SKEW_MS) {
    throw new Error("--opt-in-at cannot be in the future");
  }

  let sendAt: Date | undefined;
  if (options.at) {
    sendAt = parseIso(options.at, "--at");
    if (sendAt.getTime() <= now.getTime()) {
      throw new Error("--at must be in the future");
    }
    if (sendAt.getTime() - now.getTime() > MAX_SCHEDULE_AHEAD_MS) {
      throw new Error("--at can be at most 30 days from now");
    }
  }

  const parameters = [
    ...(options.param ?? []).map((text) => ({ text })),
    ...(options.paramName ?? []).map(parseNamedParam),
  ];

  const body: WhatsappSendRequest = {
    connection_id: connection,
    template: { name: template, language, parameters },
    opt_in: {
      source: optInSource as WhatsappOptInSource,
      recorded_at: optInAt.toISOString(),
    },
  };
  if (to) body.to = to;
  if (userKey) body.user_key = userKey;
  if (sendAt) body.send_at = sendAt.toISOString();
  const idempotencyKey = options.idempotencyKey?.trim();
  if (idempotencyKey) body.idempotency_key = idempotencyKey;
  return body;
}

export async function runWhatsappSend(
  options: WhatsappSendOptions,
): Promise<void> {
  const body = buildWhatsappSendBody(options);
  const projectId = options.projectId?.trim() || (await requireProjectId());
  logStep(`Sending WhatsApp template "${body.template.name}"`);

  const credentials = await requireCredentials();
  const api = createApiFromCredentials(credentials);
  let result;
  try {
    result = await api.sendWhatsappMessage(projectId, body);
  } catch (error) {
    throw mapWhatsappError(error);
  }

  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  const verb = result.status === "scheduled" ? "scheduled" : "queued";
  console.log(
    `WhatsApp message ${verb}: message_id=${result.message_id} conversation_id=${result.conversation_id}`,
  );
}
