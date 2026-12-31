import { readFile } from "node:fs/promises";
import { basename } from "node:path";

import { USER_ORG_ID_HEADER, isUserApiKeyToken } from "./auth-headers.js";
import { logApiBase, logVerbose } from "./command-log.js";
import {
  isIdempotentHttpMethod,
  RetryableHttpStatusError,
  shouldRetryHttpResponse,
  withHttpRetries,
} from "./http-retry.js";
import type { AgentVersionWarning } from "./agent-version.js";
import {
  formatTosNotAcceptedMessage,
  isTosNotAcceptedError,
} from "./tos-gate.js";

export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    /** Request field a 400 is about; older servers do not send it. */
    field?: string;
    request_id?: string;
    error_id?: string;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly field?: string;
  readonly requestId?: string;
  readonly errorId?: string;

  constructor(status: number, message: string, body?: ApiErrorBody) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.error?.code;
    this.field = body?.error?.field;
    this.requestId = body?.error?.request_id;
    this.errorId = body?.error?.error_id;
  }
}

export const NON_JSON_RESPONSE_CODE = "NON_JSON_RESPONSE";

const BODY_EXCERPT_MAX_CHARS = 160;

/** Short, single-line description of a non-JSON body: the HTML `<title>` when present, else the first characters. */
export function nonJsonBodyExcerpt(text: string): string {
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(text)?.[1];
  const source = title && title.trim().length > 0 ? title : text;
  const collapsed = source.replace(/\s+/g, " ").trim();
  return collapsed.length > BODY_EXCERPT_MAX_CHARS
    ? `${collapsed.slice(0, BODY_EXCERPT_MAX_CHARS)}…`
    : collapsed;
}

/**
 * The API answered with a body that is not JSON (an edge or proxy error page, HTML).
 * Carries the HTTP status and a short excerpt instead of a raw JSON parse error.
 */
export class NonJsonResponseError extends ApiError {
  readonly method: string;
  readonly pathname: string;
  readonly excerpt: string;

  constructor(method: string, pathname: string, status: number, text: string) {
    const excerpt = nonJsonBodyExcerpt(text);
    super(
      status,
      `Unexpected non-JSON response from ${method} ${pathname} (HTTP ${status}): ${excerpt}`,
      { error: { code: NON_JSON_RESPONSE_CODE } },
    );
    this.name = "NonJsonResponseError";
    this.method = method;
    this.pathname = pathname;
    this.excerpt = excerpt;
  }
}

/** Parse a JSON response body; a non-JSON body throws {@link NonJsonResponseError}. */
export function parseJsonResponseBody<T>(
  method: string,
  pathname: string,
  status: number,
  text: string,
): T | null {
  if (text.trim().length === 0) {
    return null;
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new NonJsonResponseError(method, pathname, status, text);
  }
}

const CANARY_ERROR_MESSAGES: Record<string, string> = {
  plan_feature_unavailable:
    "Canary deployments need the Advanced or Ultimate plan.",
  canary_active:
    "A canary is running. Promote or abort it before a normal deploy.",
  canary_already_active:
    "A canary is already running. Promote or abort it first.",
  canary_not_active: "No canary is running for this project.",
  canary_build_mismatch:
    "The running canary is a different build than the one requested.",
  previous_canary_draining:
    "The previous version is still finishing its calls. Run `voicethere canary status` and start the canary once it has stopped.",
};

const CANARY_INVALID_CODES = new Set([
  "invalid_canary_pods",
  "invalid_failure_rate",
  "invalid_min_sessions",
  "invalid_routing_context_field",
]);

/** One-line message for a known canary error code, else null. */
export function canaryErrorMessage(error: ApiError): string | null {
  const mapped = error.code ? CANARY_ERROR_MESSAGES[error.code] : undefined;
  if (mapped) return mapped;
  if (error.code && CANARY_INVALID_CODES.has(error.code)) {
    return `Invalid canary setting: ${error.message}`;
  }
  return null;
}

export function formatCliError(error: unknown): string {
  if (error instanceof ApiError) {
    const lines = [`Error: ${canaryErrorMessage(error) ?? error.message}`];
    if (error.errorId) {
      lines.push(`error_id: ${error.errorId}`);
    }
    if (error.requestId) {
      lines.push(`request_id: ${error.requestId}`);
    }
    return lines.join("\n");
  }
  if (error instanceof Error) {
    return `Error: ${error.message}`;
  }
  return `Error: ${String(error)}`;
}

function formatHttpRetryLog(error: unknown): string {
  if (error instanceof RetryableHttpStatusError) {
    return `HTTP ${error.status}`;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

export interface BinaryDownloadResult {
  bytes: Buffer;
  filename: string | null;
}

/** Parse `Content-Disposition` attachment filename (quoted or RFC 5987). */
export function parseContentDispositionFilename(
  header: string | null,
): string | null {
  if (!header) {
    return null;
  }

  const starMatch = /filename\*\s*=\s*([^;]+)/i.exec(header);
  if (starMatch) {
    const raw = starMatch[1].trim().replace(/^"|"$/, "");
    const utf8Match = /^UTF-8''(.+)$/i.exec(raw);
    const encoded = utf8Match ? utf8Match[1] : raw;
    try {
      return decodeURIComponent(encoded);
    } catch {
      return encoded;
    }
  }

  const quoted = /filename\s*=\s*"([^"]+)"/i.exec(header);
  if (quoted) {
    return quoted[1];
  }

  const unquoted = /filename\s*=\s*([^;\s]+)/i.exec(header);
  if (unquoted) {
    return unquoted[1].replace(/^"|"$/, "");
  }

  return null;
}

export function throwApiErrorFromResponse(
  method: string,
  pathname: string,
  status: number,
  text: string,
): void {
  const payload = parseJsonResponseBody<ApiErrorBody>(
    method,
    pathname,
    status,
    text,
  );
  const errorBody =
    payload && typeof payload === "object" && "error" in payload
      ? payload
      : undefined;
  const message = isTosNotAcceptedError(errorBody)
    ? formatTosNotAcceptedMessage(errorBody, errorBody?.error?.message ?? "")
    : (errorBody?.error?.message ??
      `Request failed: ${method} ${pathname} (${status})`);
  logVerbose(`error: ${errorBody?.error?.code ?? "unknown"} — ${message}`);
  throw new ApiError(status, message, errorBody);
}

export interface Project {
  id: string;
  org_id: string;
  name: string;
  slug: string;
  active_build_id: string | null;
  deployed_build_id: string | null;
  deployed_at: string | null;
  is_deployed: boolean;
  created_at: string;
}

export interface ProjectSourceFile {
  path: string;
  content: string;
}

export interface ProjectSourceResponse {
  project_id: string;
  entry_path: string;
  files: ProjectSourceFile[];
  revision: number;
  updated_at?: string | null;
  /** Absent on API versions before the agent version warning. */
  agent_version_warning?: AgentVersionWarning | null;
}

export interface PutProjectSourceInput {
  entry_path: string;
  files: ProjectSourceFile[];
  revision: number;
  /** Optional note stored with the saved version (at most 200 characters). */
  message?: string;
}

export interface SourceVersionActor {
  type: "user" | "api_key" | "user_api_key" | "system";
  user_id: string | null;
  api_key_id: string | null;
  user_api_key_id: string | null;
}

export interface SourceVersionSummary {
  revision: number;
  created_at: string;
  source: string;
  message: string | null;
  actor: SourceVersionActor;
  entry_path: string;
  file_count: number;
  total_bytes: number;
  build_ids: string[];
  is_current: boolean;
}

export interface SourceVersionListResponse {
  versions: SourceVersionSummary[];
  next_before: number | null;
}

export type SourceVersionResponse = SourceVersionSummary & {
  files: ProjectSourceFile[];
};

export interface SourceVersionDiffFile {
  path: string;
  status: "added" | "removed" | "modified" | "unchanged";
  before: string | null;
  after: string | null;
}

export interface SourceVersionDiffResponse {
  from: number;
  to: number;
  entry_path_from: string;
  entry_path_to: string;
  files: SourceVersionDiffFile[];
}

export interface Build {
  id: string;
  project_id: string;
  storage_path?: string;
  size_bytes: number;
  checksum_sha256: string;
  validation_status: string;
  message?: string | null;
  created_at: string;
  /** Absent on API versions before the agent version warning. */
  agent_version_warning?: AgentVersionWarning | null;
}

export interface PromoteResult {
  project_id: string;
  active_build_id: string;
  active_storage_path: string;
}

export type DeploymentStatus = "queued" | "active" | "completed" | "failed";

export type DeploymentMode = "drain" | "force" | "undeploy";

export type DeploymentFailureClass = "customer" | "platform" | "transient";

/** Why a deploy failed, and who has to act. Absent on older API versions. */
export interface DeploymentFailure {
  class: DeploymentFailureClass;
  code: string;
  message: string;
  retrying: boolean;
  attempt: number | null;
  max_attempts: number | null;
  /** Set only for class "platform". */
  support_email: string | null;
}

export interface DeploymentJob {
  id: string;
  org_id: string;
  project_id: string;
  build_id: string;
  status: DeploymentStatus;
  mode: DeploymentMode;
  bullmq_job_id: string | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
  retry_after_ms?: number | null;
  /** The next three fields are absent on API versions before failure classification. */
  failure?: DeploymentFailure | null;
  trace_id?: string | null;
  started_at?: string | null;
  /** Absent on API versions before the agent version warning. */
  agent_version_warning?: AgentVersionWarning | null;
}

export type DeploymentRequesterKind =
  "user" | "api_key" | "personal_api_key" | "system" | "unknown";

export interface DeploymentRequestedBy {
  kind: DeploymentRequesterKind;
  label: string | null;
}

/** One row of the project deployment history (`GET /projects/{id}/deployments`). */
export interface DeploymentSummary {
  id: string;
  build_id: string;
  mode: DeploymentMode;
  status: DeploymentStatus;
  error: string | null;
  created_at: string;
  completed_at: string | null;
  last_event_at: string | null;
  event_count: number;
  /** Absent on API versions before deployment requester support. */
  requested_by?: DeploymentRequestedBy;
  /** Absent on API versions before failure classification. */
  failure?: DeploymentFailure | null;
  trace_id?: string | null;
  started_at?: string | null;
}

export interface DeploymentEvent {
  id: string;
  type: string;
  occurred_at: string;
  details: Record<string, unknown>;
}

export interface ListProjectDeploymentsQuery {
  /** 1–50; the API default is 20. */
  limit?: number;
  /** Exclusive `created_at` cursor (ISO 8601). */
  before?: string;
}

export interface ListProjectDeploymentsResponse {
  deployments: DeploymentSummary[];
  next_before: string | null;
}

export interface DeploymentEventsResponse {
  deployment: DeploymentSummary;
  events: DeploymentEvent[];
  /** True when the events were derived from the job row (start and end only). */
  derived: boolean;
}

export type ProjectDeletionJobStatus =
  "queued" | "running" | "completed" | "failed";

export type ProjectDeletionStep =
  "undeploy" | "wait_undeploy" | "delete_project";

export interface ProjectDeletionJob {
  id: string;
  project_id: string;
  status: ProjectDeletionJobStatus;
  step: ProjectDeletionStep;
  error: string | null;
  created_at: string;
  completed_at: string | null;
  retry_after_ms?: number | null;
}

export type DeleteProjectResult =
  { mode: "completed" } | { mode: "queued"; jobId: string };

export interface ProjectSecretEntry {
  name: string;
  masked_value: string;
  created_at: string;
  updated_at: string;
}

export interface ProjectEnvEntry {
  key: string;
  value: string;
}

export interface ProjectEnvListResponse {
  project_id: string;
  variables: ProjectEnvEntry[];
}

export interface ProjectSecretListResponse {
  project_id: string;
  secrets: ProjectSecretEntry[];
}

export interface ProjectServicePort {
  name: string;
  port: number;
}

export type ProjectServiceHealth =
  { type: "http"; path: string; port: number } | { type: "tcp"; port: number };

export type ProjectServiceEnvFromProject = "none" | "selected" | "all";
export type ProjectServiceRunMode = "on_demand" | "always_on";

/** PUT body for `/projects/{id}/services/{name}`. */
export interface ProjectServiceInput {
  image: string;
  registryCredential?: string;
  ports: ProjectServicePort[];
  command?: string[];
  args?: string[];
  envPlain?: Record<string, string>;
  envFromProject?: ProjectServiceEnvFromProject;
  envKeys?: string[];
  secretKeys?: string[];
  cpuMillis?: number;
  memoryMib?: number;
  runMode?: ProjectServiceRunMode;
  idleStopMinutes?: number;
  health: ProjectServiceHealth;
  startTimeoutS?: number;
  enabled?: boolean;
}

/** Service as returned by the API: the input fields plus server-owned ones. */
export interface ProjectServiceView extends Partial<ProjectServiceInput> {
  name: string;
  [key: string]: unknown;
}

export interface ProjectServiceListResponse {
  services: ProjectServiceView[];
  maxServices: number;
}

export interface ProjectServiceSetResponse {
  service: ProjectServiceView;
  requiresRedeploy: boolean;
}

export interface ProjectServiceRotateTokenResponse {
  tokenVersion: number;
  previousValidUntil: string | null;
}

export interface RegistryCredentialEntry {
  name: string;
  registryHost: string;
  username: string;
  updatedAt: string;
}

export interface RegistryCredentialInput {
  registryHost: string;
  username: string;
  password: string;
}

export interface NpmRegistryEntry {
  scope: string;
  registryUrl: string;
  extraHosts: string[];
  tokenSecretName: string | null;
  updatedAt: string;
}

export interface NpmRegistryInput {
  registryUrl: string;
  extraHosts?: string[];
  tokenSecretName?: string | null;
}

export type CanaryRoutingMode = "round_robin" | "customer_context";

export type CanaryFlowErrorRateMode = "absolute" | "delta_vs_stable";

/** Canary options shared by `POST /deployments` and `PATCH /projects/{id}/canary`. */
export interface CanarySettingsInput {
  auto_abort_enabled?: boolean;
  max_failure_rate_pct?: number;
  min_sessions?: number;
  /** 0 to 100; null turns the flow-error check off (PATCH only). */
  max_flow_error_rate_pct?: number | null;
  flow_error_rate_mode?: CanaryFlowErrorRateMode;
  routing_mode?: CanaryRoutingMode;
  routing_context_field?: string | null;
}

export interface CreateDeploymentInput extends CanarySettingsInput {
  project_id: string;
  build_id?: string;
  mode?: "drain" | "force";
  trace_id?: string;
  canary_pods?: number;
}

export interface PatchCanaryInput extends CanarySettingsInput {
  canary_pods?: number;
}

export interface CanaryView {
  id: string;
  status: string;
  stable_build_id: string;
  canary_build_id: string;
  canary_pods: number;
  plan_max_pods: number;
  traffic_share_pct: number;
  auto_abort_enabled: boolean;
  max_failure_rate_pct: number;
  min_sessions: number;
  max_flow_error_rate_pct?: number | null;
  flow_error_rate_mode?: CanaryFlowErrorRateMode;
  routing_mode: CanaryRoutingMode;
  routing_context_field: string | null;
  started_at: string;
  ended_at: string | null;
  end_reason: string | null;
}

export interface CanaryResponse {
  canary: CanaryView | null;
  live: {
    stable_build_id: string;
    canary_build_id: string;
    canary_pods: number;
    plan_max_pods: number;
    routing_mode: CanaryRoutingMode;
    started_at: string;
  } | null;
  plan_max_pods: number;
  pod_options: number[];
  /** True while the previous version still finishes calls; absent or null when unknown. */
  previous_version_draining?: boolean | null;
}

export interface CanaryActionResponse {
  already_done: boolean;
  canary: CanaryView;
  promoted?: true;
  aborted?: true;
}

export interface DeploymentMetricsRow {
  build_id: string | null;
  sessions: number;
  failed: number;
  /** Percent, 0 to 100. */
  failure_rate: number;
  top_failure_keys: Array<{ key: string; count: number }>;
  /** Sessions whose flow-error count arrived; absent from older platforms. */
  flow_sessions?: number;
  sessions_with_flow_errors?: number;
  /** Percent, 0 to 100; null when the build has no flow sessions. */
  flow_error_rate_pct?: number | null;
  flow_errors_total?: number;
  flow_errors_unhandled_total?: number;
  top_flow_error_codes?: Array<{ code: string; count: number }>;
  build: { id: string; message: string | null; created_at: string } | null;
}

export interface DeploymentMetricsResponse {
  project_id: string;
  from: string;
  to: string;
  deployments: DeploymentMetricsRow[];
}

export interface ProjectSettingsResponse {
  project_id: string;
  settings: {
    mode?: "voice" | "data" | "voice+data";
    warm_pool_enabled: boolean;
    redis_enabled: boolean;
    webhooks_enabled: boolean;
    idle_scale_down_seconds: number;
    data_only?: boolean;
    shared_child_per_session?: boolean;
    agent_crash_policy?: "disconnect_all" | "restart_child";
  };
  defaults?: {
    mode?: "voice" | "data" | "voice+data";
    warm_pool_enabled: boolean;
    redis_enabled: boolean;
    webhooks_enabled: boolean;
    idle_scale_down_seconds: number;
    data_only?: boolean;
    shared_child_per_session?: boolean;
    agent_crash_policy?: "disconnect_all" | "restart_child";
  };
}

export interface ProjectSessionSettingsResponse {
  project_id: string;
  settings: {
    error_message?: string;
    idle_timeout_enabled?: boolean;
    idle_timeout_seconds?: number;
    data_only_idle_timeout_seconds?: number;
    idle_timeout_voice_activity?: boolean;
    idle_timeout_dc_inbound?: boolean;
    idle_timeout_chat_activity?: boolean;
    max_session_minutes?: number;
    max_session_close_reason?: string | null;
    conversation_history_enabled?: boolean;
    conversation_recording_enabled?: boolean;
    conversation_recording_metered_overage_enabled?: boolean;
    stt_enabled?: boolean;
  };
}

export type ProjectSessionSettingKey =
  keyof ProjectSessionSettingsResponse["settings"];

export interface ProjectBillingSettingsResponse {
  project_id: string;
  budget_cap_amount: number | null;
  budget_cap_currency: string | null;
  metered_overage_enabled: boolean;
  conversation_overage_enabled: boolean;
  agent_log_overage_enabled: boolean;
  org_metered_overage_enabled: boolean;
  org_payment_ready: boolean;
  effective_metered_overage_enabled: boolean;
  org_budget_cap_amount: number | null;
  org_budget_cap_currency: string | null;
  period: Record<string, unknown> | null;
  validation_warning: string | null;
}

export interface UpdateProjectBillingSettingsInput {
  budget_cap_amount?: number | null;
  budget_cap_currency?: "eur" | "usd" | string | null;
  metered_overage_enabled?: boolean;
  conversation_overage_enabled?: boolean;
  agent_log_overage_enabled?: boolean;
}

import type { VoiceVendorId } from "@node-webrtc-rust/voice-catalog";

/**
 * Voice provider ids accepted by the CLI (excludes SDK `mock` vendor).
 */
export type VoiceProviderId = Exclude<VoiceVendorId, "mock">;

export interface ProjectVoiceSettings {
  stt_provider: VoiceProviderId;
  tts_provider: VoiceProviderId;
  stt_model_id: string;
  tts_model_id: string;
  stt_model?: string;
  stt_language?: string;
  tts_model?: string;
  tts_voice?: string;
}

/** A voice-advanced setting key such as `vad.threshold`; the valid keys come from the API. */
export type VoiceAdvancedSettingKey = string;

/** One entry of `definitions` in the voice-advanced-settings response. */
export interface VoiceAdvancedDefinition {
  key: string;
  /** Where `overrides`, `settings` and `defaults` hold this key. */
  path: string[];
  type: "boolean" | "number" | "string";
  default: boolean | number | string;
  min?: number;
  max?: number;
  integer?: boolean;
  enum?: string[];
  label: string;
  description: string;
  /** Voice engine config path, or null for a VoiceThere-only key. */
  engineKey: string | null;
}

export interface ProjectVoiceAdvancedSettingsResponse {
  project_id: string;
  settings: Record<string, unknown>;
  overrides?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
  /** Absent on platforms that predate the field. */
  definitions?: VoiceAdvancedDefinition[];
}

export interface VoiceCatalogModel {
  id: string;
  label: string;
  language: string;
  bundle?: string;
  kind?: string;
  speaker_id?: number;
}

export interface VoiceCatalogResponse {
  default_stt_model_id: string;
  default_tts_model_id: string;
  default_stt_provider: VoiceProviderId;
  default_tts_provider: VoiceProviderId;
  stt_models: VoiceCatalogModel[];
  tts_models: VoiceCatalogModel[];
  stt_providers: Array<{
    id: VoiceProviderId;
    label: string;
    notes: string;
    required_credentials: Array<{
      runner_key: string;
      agent_secret_key: string;
      label: string;
      description: string;
    }>;
    optional_env: Array<{
      runner_key: string;
      agent_env_key: string;
      label: string;
      description: string;
      placeholder?: string;
    }>;
  }>;
  tts_providers: Array<{
    id: VoiceProviderId;
    label: string;
    notes: string;
    required_credentials: Array<{
      runner_key: string;
      agent_secret_key: string;
      label: string;
      description: string;
    }>;
    optional_env: Array<{
      runner_key: string;
      agent_env_key: string;
      label: string;
      description: string;
      placeholder?: string;
    }>;
  }>;
}

/** Lean Sherpa catalog from GET /voice/sherpa-models (CLI selection). */
export interface SherpaModelsResponse {
  default_stt_model_id: string;
  default_tts_model_id: string;
  release_stt_base: string;
  release_tts_base: string;
  release_stt_tag_url?: string;
  release_tts_tag_url?: string;
  stt_models: Array<{
    id: string;
    label: string;
    language: string;
    bundle: string;
    kind: string;
  }>;
  tts_models: Array<{
    id: string;
    label: string;
    language: string;
    bundle: string;
    kind: string;
    speaker_id: number;
  }>;
}

export type ApiKeyKind = "admin" | "client";

export interface ApiKeyEntry {
  id: string;
  name: string;
  kind: ApiKeyKind;
  key_prefix: string;
  project_id: string | null;
  project_name: string | null;
  created_at: string;
  expires_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
}

export interface ApiKeyListResponse {
  api_keys: ApiKeyEntry[];
}

export interface CreateApiKeyInput {
  name: string;
  kind?: ApiKeyKind;
  project_id?: string;
  expires_in_days?: number;
}

export interface CreateApiKeyResponse extends ApiKeyEntry {
  api_key: string;
}

export type ProjectSettingKey =
  | "mode"
  | "warm_pool_enabled"
  | "redis_enabled"
  | "webhooks_enabled"
  | "idle_scale_down_seconds"
  | "data_only"
  | "shared_child_per_session"
  | "agent_crash_policy";

export type ProjectSubscriptionTier = "free" | "ultimate";
export type OrgSubscriptionStatus = "active" | "canceled";

export interface OrgSubscription {
  id: string;
  org_id: string;
  project_id: string | null;
  tier: ProjectSubscriptionTier;
  price_id: string | null;
  status: OrgSubscriptionStatus;
  created_at: string;
  updated_at: string;
  canceled_at: string | null;
}

export interface ProjectSubscriptionResponse {
  project_id: string;
  subscription: OrgSubscription | null;
}

export type UsagePeriod = "24h" | "7d" | "30d" | "utc_month";

export interface UsageKindTotal {
  kind: string;
  raw_quantity: number;
  millicredits: number;
  credits: number;
}

export interface ProjectUsageResponse {
  org_id: string;
  project_id: string;
  period: UsagePeriod | null;
  range_start: string | null;
  range_end: string | null;
  bucket: "hour" | "day";
  total_credits: number;
  totals: UsageKindTotal[];
  series: unknown[];
  balance: {
    period_start: string;
    included_millicredits: number;
    pack_millicredits: number;
    consumed_millicredits: number;
    remaining_millicredits: number;
    remaining_credits: number;
  } | null;
}

export interface OrgUsageResponse {
  org_id: string;
  project_ids: string[];
  period: UsagePeriod | null;
  range_start: string | null;
  range_end: string | null;
  bucket: "hour" | "day";
  total_credits: number;
  totals: UsageKindTotal[];
  series: unknown[];
  balance: ProjectUsageResponse["balance"];
}

export type UsageQuery = {
  period?: UsagePeriod;
  from?: string;
  to?: string;
  bucket?: "hour" | "day";
  projectIds?: string[];
};

function buildUsageQuery(params: UsageQuery = {}): string {
  const search = new URLSearchParams();
  if (params.period) search.set("period", params.period);
  if (params.from) search.set("from", params.from);
  if (params.to) search.set("to", params.to);
  if (params.bucket) search.set("bucket", params.bucket);
  if (params.projectIds?.length) {
    search.set("project_ids", params.projectIds.join(","));
  }
  const query = search.toString();
  return query ? `?${query}` : "";
}

export type ProjectSessionStatus = "active" | "ended" | "failed";

export interface ProjectSessionEntry {
  id: string;
  orchestrator_session_id: string;
  status: ProjectSessionStatus;
  build_id: string | null;
  created_at: string;
  billing_started_at: string | null;
  ended_at: string | null;
  end_reason: string | null;
  billable_seconds: number | null;
  expires_at: string | null;
}

export interface ProjectSessionListResponse {
  sessions: ProjectSessionEntry[];
  start: number;
  end: number;
  count: number;
}

export interface ProjectSessionListFilter {
  /** Only `failed` is supported by the API. */
  outcome?: "failed";
  /** Failure reason key (as listed under failures / end_reasons in session metrics). */
  reason?: string;
  /** ISO 8601 lower bound. */
  from?: string;
  /** ISO 8601 upper bound. */
  to?: string;
}

/** Metrics window: a preset or an explicit ISO 8601 `start` + `end`. */
export type MetricsRange = { period?: string } | { start: string; end: string };

export interface ProjectMetricsResponse {
  project_id: string;
  period: string | null;
  range_start: string | null;
  range_end: string | null;
  active_sessions: number;
  sessions_started: number;
  sessions_ended: number;
  sessions_failed: number;
  billable_seconds: number;
  monthly_billable_seconds: number;
  error_rate: number;
  sessions_in_queue: number;
  avg_queue_wait_seconds: number | null;
  finalize_supabase_patches_total: number;
  active_build_id: string | null;
  last_deploy_at: string | null;
}

export interface SessionMetricsPoint {
  bucket_start: string;
  started: number;
  completed: number;
  failed: number;
  never_connected: number;
  peak_concurrent: number;
  connect_p50_s: number | null;
  connect_p95_s: number | null;
  queue_wait_p50_s: number | null;
  queue_wait_p95_s: number | null;
  queued: number;
}

export interface ProjectSessionMetricsResponse {
  project_id: string;
  period: string | null;
  range_start: string;
  range_end: string;
  bucket_seconds: number;
  series: SessionMetricsPoint[];
  plan_concurrency_limit: number | null;
  duration_buckets: Array<{ label: string; count: number }>;
  duration_p50_s: number | null;
  duration_p95_s: number | null;
  connect_p50_s: number | null;
  connect_p95_s: number | null;
  queue_wait_p95_s: number | null;
  failures: Array<{ code: string; count: number }>;
  end_reasons: Array<{ reason: string; count: number }>;
}

export interface AgentMetricsPoint {
  bucket_start: string;
  warn: number;
  error: number;
  info: number;
  crashes: number;
}

export interface ProjectAgentMetricsResponse {
  project_id: string;
  period: string | null;
  range_start: string;
  range_end: string;
  bucket_seconds: number;
  series: AgentMetricsPoint[];
  top_errors: Array<{ message: string; count: number }>;
  turns_per_conversation_p50: number | null;
  turns_per_conversation_p95: number | null;
}

export interface VoiceLatencyBlock {
  p50_ms: number | null;
  p95_ms: number | null;
  p99_ms: number | null;
  series: Array<{
    t: number;
    p50: number | null;
    p95: number | null;
    p99: number | null;
  }>;
}

export interface ProjectVoiceMetricsResponse {
  project_id: string;
  period: string | null;
  range_start: string;
  range_end: string;
  available: boolean;
  range_too_long: boolean;
  stt: VoiceLatencyBlock;
  tts: VoiceLatencyBlock;
  turn_response: VoiceLatencyBlock;
  final_to_audio: VoiceLatencyBlock;
  finalize_delay: VoiceLatencyBlock;
  tts_first_audio: VoiceLatencyBlock;
}

export type AgentLogLevel = "debug" | "info" | "warn" | "error";

export interface AgentLogEntry {
  id: string;
  org_id: string;
  project_id: string;
  session_id: string | null;
  orchestrator_session_id: string | null;
  level: AgentLogLevel;
  message: string;
  fields: Record<string, unknown>;
  created_at: string;
}

export interface ListAgentLogsQuery {
  limit?: number;
  q?: string;
  level?: AgentLogLevel;
  fieldPath?: string;
  fieldValue?: string;
  /** ISO 8601 lower bound. */
  from?: string;
  /** ISO 8601 upper bound. */
  to?: string;
}

export interface ProjectLogsResponse {
  project_id: string;
  orchestrator_session_id?: string;
  logs: AgentLogEntry[];
}

export type ConversationRole = "user" | "agent" | "tool";

export interface ConversationToolCall {
  tool: string;
  source?: string;
  kind?: string;
  startedAt?: string;
  durationMs?: number | null;
  isError?: boolean;
  input?: unknown;
  output?: unknown;
  redaction?: unknown;
  truncated?: boolean;
  callId?: string;
  turnId?: string;
  sessionId?: string;
}

export interface ConversationSessionSummary {
  id: string;
  orchestratorSessionId: string;
  startedAt: string | null;
  endedAt: string | null;
  turnCount: number;
  /** Tool calls of the session. Missing on an older platform; null when the count failed. */
  toolCallCount?: number | null;
  createdAt: string;
}

export interface ConversationTurn {
  turnIndex: number;
  role: ConversationRole;
  eventType: string;
  text: string;
  occurredAt: string;
  toolCall?: ConversationToolCall;
}

export interface ConversationSearchMatch {
  orchestratorSessionId: string;
  turnIndex: number;
  role: ConversationRole;
  eventType: string;
  text: string;
  occurredAt: string;
}

export interface ConversationTimeWindowQuery {
  period?: UsagePeriod;
  from?: string;
  to?: string;
}

export interface ListProjectConversationsQuery extends ConversationTimeWindowQuery {
  limit?: number;
  q?: string;
  cursor?: string;
}

export type CreateConversationExportBody =
  | { mode: "ids"; sessionIds: string[] }
  | { mode: "session"; sessionId: string }
  | {
      mode: "filter";
      q?: string;
      period?: UsagePeriod;
      from?: string;
      to?: string;
    };

export type ConversationExportJobStatus =
  "queued" | "active" | "completed" | "failed";

export interface ConversationExportJobProgress {
  conversations_total: number;
  conversations_done: number;
}

export interface ConversationExportJobResponse {
  job_id: string;
  status: ConversationExportJobStatus;
  progress: ConversationExportJobProgress;
  error?: string | null;
  download_url?: string | null;
  expires_at?: string | null;
  created_at: string;
  completed_at?: string | null;
}

export type SessionRecordingStatus = "pending" | "ready" | "failed";

export type SessionRecordingFormat = "opus" | "wav";

export interface SessionRecordingPlayPayload {
  project_id: string;
  orchestrator_session_id: string;
  status: SessionRecordingStatus;
  format: SessionRecordingFormat;
  duration_ms: number;
  byte_size: number;
  created_at: string;
  play_url?: string;
  play_url_expires_at?: string;
}

export interface ListProjectConversationsResponse {
  project_id: string;
  conversations: ConversationSessionSummary[];
  matches?: ConversationSearchMatch[];
  q?: string;
  next_cursor?: string | null;
  has_more?: boolean;
}

export interface SessionConversationResponse {
  project_id?: string;
  orchestrator_session_id?: string;
  conversation: Omit<ConversationSessionSummary, "createdAt">;
  turns: ConversationTurn[];
  toolCallsUnavailable?: boolean;
  toolCallsTruncated?: boolean;
}

export type ProjectWidgetPublishStatus =
  "idle" | "queued" | "publishing" | "published" | "failed";

export type WidgetMessageRoleTheme = {
  fontFamily?: string;
  fontSize?: string;
  color?: string;
  bubble?: string;
};

export type VoiceThereWidgetChatTheme = {
  incoming?: WidgetMessageRoleTheme;
  outgoing?: WidgetMessageRoleTheme;
  headerBackground?: string;
  inputBackground?: string;
  inputColor?: string;
  panelWidth?: string;
  panelHeight?: string;
  panelRadius?: string;
};

export type VoiceThereWidgetTheme = {
  primary?: string;
  background?: string;
  text?: string;
  fontFamily?: string;
  fontSize?: string;
  chat?: VoiceThereWidgetChatTheme;
};

export type WidgetPositionOffset = {
  top?: string;
  right?: string;
  bottom?: string;
  left?: string;
};

export type VoiceThereWidgetConfigV1 = {
  v: 1;
  publicId?: string;
  projectId?: string;
  apiBase?: string;
  revision?: number;
  preset?:
    "pill-dark" | "pill-light" | "rounded-card" | "minimal-bar" | "voice-orb";
  theme?: VoiceThereWidgetTheme;
  launcherLabel?: string;
  greeting?: string;
  position?:
    | "bottom-right"
    | "bottom-left"
    | "top-right"
    | "top-left"
    | "bottom-center"
    | "top-center"
    | "center-right"
    | "center-left"
    | "custom";
  positionOffset?: WidgetPositionOffset;
  customCss?: string;
  mode?: "chat" | "voice";
};

export type MessagingChannel = "whatsapp" | "telegram";

export interface DeleteMessagingConversationResponse {
  deleted: true;
  voice_uploads_deleted: number;
  voice_uploads_kept_referenced: number;
}

export interface VoiceUploadCounts {
  deleted: number;
  kept_referenced: number;
  truncated?: boolean;
  skipped_recent?: number;
}

export interface VoiceUpload {
  name: string;
  connection_id: string;
  bytes: number | null;
  created_at: string | null;
  conversation_ids: string[];
}

export interface ListVoiceUploadsResponse {
  uploads: VoiceUpload[];
  truncated: boolean;
}

export type WhatsappTemplateParameter = { name?: string; text: string };

export interface WhatsappSendRequest {
  connection_id: string;
  to?: string;
  user_key?: string;
  template: {
    name: string;
    language: string;
    parameters: WhatsappTemplateParameter[];
  };
  opt_in: { source: "api" | "dashboard"; recorded_at: string };
  send_at?: string;
  idempotency_key?: string;
}

export interface WhatsappSendResponse {
  conversation_id: string;
  message_id: string;
  status: "queued" | "scheduled";
}

export interface ProjectWidgetConfigResponse {
  project_id: string;
  public_id: string;
  draft: VoiceThereWidgetConfigV1;
  published: VoiceThereWidgetConfigV1 | null;
  published_revision: number;
  publish_status: ProjectWidgetPublishStatus;
  publish_error: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

function buildConversationSearchParams(
  query: ListProjectConversationsQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  if (query.limit != null) {
    params.set("limit", String(query.limit));
  }
  if (query.q?.trim()) {
    params.set("q", query.q.trim());
  }
  if (query.period) {
    params.set("period", query.period);
  }
  if (query.from) {
    params.set("from", query.from);
  }
  if (query.to) {
    params.set("to", query.to);
  }
  if (query.cursor?.trim()) {
    params.set("cursor", query.cursor.trim());
  }
  return params;
}

function buildAgentLogsSearchParams(
  query: ListAgentLogsQuery,
): URLSearchParams {
  const params = new URLSearchParams();
  if (query.limit != null) {
    params.set("limit", String(query.limit));
  }
  if (query.q?.trim()) {
    params.set("q", query.q.trim());
  }
  if (query.level) {
    params.set("level", query.level);
  }
  if (query.fieldPath?.trim()) {
    params.set("fieldPath", query.fieldPath.trim());
  }
  if (query.fieldValue?.trim()) {
    params.set("fieldValue", query.fieldValue.trim());
  }
  if (query.from?.trim()) {
    params.set("from", query.from.trim());
  }
  if (query.to?.trim()) {
    params.set("to", query.to.trim());
  }
  return params;
}

function buildMetricsRangeSearch(range: MetricsRange): string {
  const params = new URLSearchParams();
  if ("start" in range) {
    params.set("start", range.start);
    params.set("end", range.end);
  } else if (range.period) {
    params.set("period", range.period);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

export type VoicethereApiOptions = {
  /** Sent as `x-voicethere-org-id` for personal `vthu_` keys. */
  orgId?: string;
};

export class VoicethereApi {
  private readonly orgId?: string;

  constructor(
    private readonly apiKey: string,
    private readonly apiBase: string,
    options?: VoicethereApiOptions,
  ) {
    this.orgId = options?.orgId?.trim() || undefined;
    logApiBase(apiBase);
  }

  async listProjects(): Promise<Project[]> {
    const response = await this.request<{ projects: Project[] } | Project[]>(
      "GET",
      "/projects",
    );
    return Array.isArray(response) ? response : response.projects;
  }

  async createProject(
    name: string,
    slug: string,
    template?: string,
  ): Promise<Project> {
    const body: { name: string; slug: string; template?: string } = {
      name,
      slug,
    };
    if (template?.trim()) {
      body.template = template.trim();
    }
    return this.request<Project>("POST", "/projects", {
      json: body,
    });
  }

  async getProjectSource(projectId: string): Promise<ProjectSourceResponse> {
    return this.request<ProjectSourceResponse>(
      "GET",
      `/projects/${projectId}/source`,
    );
  }

  async putProjectSource(
    projectId: string,
    input: PutProjectSourceInput,
  ): Promise<ProjectSourceResponse> {
    return this.request<ProjectSourceResponse>(
      "PUT",
      `/projects/${projectId}/source`,
      { json: input },
    );
  }

  async listProjectSourceVersions(
    projectId: string,
    options: { limit?: number; before?: number } = {},
  ): Promise<SourceVersionListResponse> {
    const params = new URLSearchParams();
    if (options.limit !== undefined) params.set("limit", String(options.limit));
    if (options.before !== undefined) {
      params.set("before", String(options.before));
    }
    const query = params.toString();
    return this.request<SourceVersionListResponse>(
      "GET",
      `/projects/${projectId}/source/versions${query ? `?${query}` : ""}`,
    );
  }

  async getProjectSourceVersion(
    projectId: string,
    revision: number,
  ): Promise<SourceVersionResponse> {
    return this.request<SourceVersionResponse>(
      "GET",
      `/projects/${projectId}/source/versions/${revision}`,
    );
  }

  async diffProjectSourceVersions(
    projectId: string,
    from: number,
    to: number,
  ): Promise<SourceVersionDiffResponse> {
    return this.request<SourceVersionDiffResponse>(
      "GET",
      `/projects/${projectId}/source/versions/diff?from=${from}&to=${to}`,
    );
  }

  async restoreProjectSourceVersion(
    projectId: string,
    revision: number,
    currentRevision: number,
  ): Promise<ProjectSourceResponse> {
    return this.request<ProjectSourceResponse>(
      "POST",
      `/projects/${projectId}/source/versions/${revision}/restore`,
      { json: { revision: currentRevision } },
    );
  }

  async getProjectSourceDownload(
    projectId: string,
  ): Promise<BinaryDownloadResult> {
    return this.requestBinary("GET", `/projects/${projectId}/source/download`);
  }

  async getProjectBuildDownload(
    projectId: string,
    buildId: string,
  ): Promise<BinaryDownloadResult> {
    return this.requestBinary(
      "GET",
      `/projects/${projectId}/builds/${encodeURIComponent(buildId)}/download`,
    );
  }

  async getProject(projectId: string): Promise<Project> {
    return this.request<Project>("GET", `/projects/${projectId}`);
  }

  async listBuilds(projectId: string): Promise<Build[]> {
    const response = await this.request<{ builds: Build[] }>(
      "GET",
      `/projects/${projectId}/builds`,
    );
    return response.builds;
  }

  async uploadBuild(
    projectId: string,
    bundlePath: string,
    message?: string,
    options: { agentVersion?: string | null } = {},
  ): Promise<Build> {
    const buffer = await readFile(bundlePath);
    const form = new FormData();
    form.append(
      "bundle",
      new Blob([buffer], { type: "application/javascript" }),
      basename(bundlePath),
    );

    const trimmedMessage = message?.trim();
    if (trimmedMessage) {
      form.append("message", trimmedMessage);
    }
    if (options.agentVersion) {
      form.append("agent_version", options.agentVersion);
    }

    return this.request<Build>("POST", `/projects/${projectId}/builds`, {
      body: form,
    });
  }

  async promote(projectId: string, buildId?: string): Promise<PromoteResult> {
    return this.request<PromoteResult>(
      "POST",
      `/projects/${projectId}/promote`,
      {
        json: buildId ? { build_id: buildId } : {},
      },
    );
  }

  async createDeployment(input: CreateDeploymentInput): Promise<DeploymentJob> {
    return this.request<DeploymentJob>("POST", "/deployments", {
      json: input,
    });
  }

  async getCanary(projectId: string): Promise<CanaryResponse> {
    return this.request<CanaryResponse>("GET", `/projects/${projectId}/canary`);
  }

  async patchCanary(
    projectId: string,
    input: PatchCanaryInput,
  ): Promise<{ canary: CanaryView }> {
    return this.request<{ canary: CanaryView }>(
      "PATCH",
      `/projects/${projectId}/canary`,
      { json: input },
    );
  }

  async promoteCanary(projectId: string): Promise<CanaryActionResponse> {
    return this.request<CanaryActionResponse>(
      "POST",
      `/projects/${projectId}/canary/promote`,
    );
  }

  async abortCanary(projectId: string): Promise<CanaryActionResponse> {
    return this.request<CanaryActionResponse>(
      "POST",
      `/projects/${projectId}/canary/abort`,
    );
  }

  async getDeploymentMetrics(
    projectId: string,
    range: { from?: string; to?: string } = {},
  ): Promise<DeploymentMetricsResponse> {
    const params = new URLSearchParams();
    if (range.from) params.set("from", range.from);
    if (range.to) params.set("to", range.to);
    const query = params.toString();
    return this.request<DeploymentMetricsResponse>(
      "GET",
      `/projects/${projectId}/deployments/metrics${query ? `?${query}` : ""}`,
    );
  }

  async undeployProject(projectId: string): Promise<DeploymentJob> {
    return this.request<DeploymentJob>(
      "POST",
      `/projects/${projectId}/undeploy`,
    );
  }

  async getDeployment(jobId: string): Promise<DeploymentJob> {
    return this.request<DeploymentJob>("GET", `/deployments/${jobId}`);
  }

  async listProjectDeployments(
    projectId: string,
    query: ListProjectDeploymentsQuery = {},
  ): Promise<ListProjectDeploymentsResponse> {
    const params = new URLSearchParams();
    if (query.limit != null) {
      params.set("limit", String(query.limit));
    }
    if (query.before) {
      params.set("before", query.before);
    }
    const suffix = params.toString();
    return this.request<ListProjectDeploymentsResponse>(
      "GET",
      `/projects/${projectId}/deployments${suffix ? `?${suffix}` : ""}`,
    );
  }

  async getDeploymentEvents(
    projectId: string,
    deploymentId: string,
  ): Promise<DeploymentEventsResponse> {
    return this.request<DeploymentEventsResponse>(
      "GET",
      `/projects/${projectId}/deployments/${encodeURIComponent(deploymentId)}/events`,
    );
  }

  async rollback(projectId: string, buildId?: string): Promise<PromoteResult> {
    return this.request<PromoteResult>(
      "POST",
      `/projects/${projectId}/rollback`,
      {
        json: buildId ? { build_id: buildId } : {},
      },
    );
  }

  async deleteProject(
    projectId: string,
    options?: { force?: boolean; confirmName?: string },
  ): Promise<DeleteProjectResult> {
    const query = options?.force ? "?force=true" : "";
    const result = await this.request<{ job_id?: string; status?: string }>(
      "DELETE",
      `/projects/${projectId}${query}`,
      {
        json: options?.confirmName
          ? { confirm_name: options.confirmName }
          : undefined,
      },
    );
    if (result.job_id) {
      return { mode: "queued", jobId: result.job_id };
    }
    return { mode: "completed" };
  }

  async getProjectDeletionJob(
    projectId: string,
    jobId: string,
  ): Promise<ProjectDeletionJob> {
    return this.request<ProjectDeletionJob>(
      "GET",
      `/projects/${projectId}/deletion/${jobId}`,
    );
  }

  async listProjectEnvironment(
    projectId: string,
  ): Promise<ProjectEnvListResponse> {
    return this.request<ProjectEnvListResponse>(
      "GET",
      `/projects/${projectId}/environment`,
    );
  }

  async getProjectEnvironmentVariable(
    projectId: string,
    key: string,
  ): Promise<ProjectEnvEntry> {
    return this.request<ProjectEnvEntry>(
      "GET",
      `/projects/${projectId}/environment/${encodeURIComponent(key)}`,
    );
  }

  async upsertProjectEnvironmentVariable(
    projectId: string,
    key: string,
    value: string,
  ): Promise<ProjectEnvEntry> {
    return this.request<ProjectEnvEntry>(
      "PUT",
      `/projects/${projectId}/environment/${encodeURIComponent(key)}`,
      { json: { value } },
    );
  }

  async deleteProjectEnvironmentVariable(
    projectId: string,
    key: string,
  ): Promise<void> {
    await this.request<Record<string, never>>(
      "DELETE",
      `/projects/${projectId}/environment/${encodeURIComponent(key)}`,
    );
  }

  async listProjectSecrets(
    projectId: string,
  ): Promise<ProjectSecretListResponse> {
    return this.request<ProjectSecretListResponse>(
      "GET",
      `/projects/${projectId}/secrets`,
    );
  }

  async createProjectSecret(
    projectId: string,
    name: string,
    value: string,
  ): Promise<ProjectSecretEntry> {
    return this.request<ProjectSecretEntry>(
      "POST",
      `/projects/${projectId}/secrets`,
      {
        json: { name, value },
      },
    );
  }

  async deleteProjectSecret(projectId: string, name: string): Promise<void> {
    await this.request<Record<string, never>>(
      "DELETE",
      `/projects/${projectId}/secrets/${encodeURIComponent(name)}`,
    );
  }

  async listProjectServices(
    projectId: string,
  ): Promise<ProjectServiceListResponse> {
    return this.request<ProjectServiceListResponse>(
      "GET",
      `/projects/${projectId}/services`,
    );
  }

  async getProjectService(
    projectId: string,
    name: string,
  ): Promise<ProjectServiceView> {
    const response = await this.request<
      ProjectServiceView | { service: ProjectServiceView }
    >("GET", `/projects/${projectId}/services/${encodeURIComponent(name)}`);
    return "service" in response
      ? (response.service as ProjectServiceView)
      : response;
  }

  async putProjectService(
    projectId: string,
    name: string,
    input: ProjectServiceInput,
  ): Promise<ProjectServiceSetResponse> {
    return this.request<ProjectServiceSetResponse>(
      "PUT",
      `/projects/${projectId}/services/${encodeURIComponent(name)}`,
      { json: input },
    );
  }

  async deleteProjectService(projectId: string, name: string): Promise<void> {
    await this.request<Record<string, never>>(
      "DELETE",
      `/projects/${projectId}/services/${encodeURIComponent(name)}`,
    );
  }

  async rotateProjectServiceToken(
    projectId: string,
    name: string,
  ): Promise<ProjectServiceRotateTokenResponse> {
    return this.request<ProjectServiceRotateTokenResponse>(
      "POST",
      `/projects/${projectId}/services/${encodeURIComponent(name)}/rotate-token`,
    );
  }

  async listRegistryCredentials(
    projectId: string,
  ): Promise<{ credentials: RegistryCredentialEntry[] }> {
    return this.request<{ credentials: RegistryCredentialEntry[] }>(
      "GET",
      `/projects/${projectId}/registry-credentials`,
    );
  }

  async putRegistryCredential(
    projectId: string,
    name: string,
    input: RegistryCredentialInput,
  ): Promise<unknown> {
    return this.request<unknown>(
      "PUT",
      `/projects/${projectId}/registry-credentials/${encodeURIComponent(name)}`,
      { json: input },
    );
  }

  async deleteRegistryCredential(
    projectId: string,
    name: string,
  ): Promise<void> {
    await this.request<Record<string, never>>(
      "DELETE",
      `/projects/${projectId}/registry-credentials/${encodeURIComponent(name)}`,
    );
  }

  async listNpmRegistries(
    projectId: string,
  ): Promise<{ registries: NpmRegistryEntry[] }> {
    return this.request<{ registries: NpmRegistryEntry[] }>(
      "GET",
      `/projects/${projectId}/npm-registries`,
    );
  }

  async putNpmRegistry(
    projectId: string,
    scope: string,
    input: NpmRegistryInput,
  ): Promise<NpmRegistryEntry> {
    return this.request<NpmRegistryEntry>(
      "PUT",
      `/projects/${projectId}/npm-registries/${encodeURIComponent(scope)}`,
      { json: input },
    );
  }

  async deleteNpmRegistry(projectId: string, scope: string): Promise<void> {
    await this.request<Record<string, never>>(
      "DELETE",
      `/projects/${projectId}/npm-registries/${encodeURIComponent(scope)}`,
    );
  }

  async listProjectSettings(
    projectId: string,
  ): Promise<ProjectSettingsResponse> {
    return this.request<ProjectSettingsResponse>(
      "GET",
      `/projects/${projectId}/settings`,
    );
  }

  async setProjectSetting(
    projectId: string,
    key: ProjectSettingKey,
    value: boolean | number | string,
  ): Promise<ProjectSettingsResponse> {
    return this.request<ProjectSettingsResponse>(
      "PATCH",
      `/projects/${projectId}/settings`,
      { json: { key, value } },
    );
  }

  async listSubscriptions(): Promise<OrgSubscription[]> {
    const response = await this.request<{ subscriptions: OrgSubscription[] }>(
      "GET",
      "/subscriptions",
    );
    return response.subscriptions;
  }

  async getProjectSubscription(
    projectId: string,
  ): Promise<ProjectSubscriptionResponse> {
    return this.request<ProjectSubscriptionResponse>(
      "GET",
      `/projects/${projectId}/subscription`,
    );
  }

  async setProjectSubscription(
    projectId: string,
    subscriptionId: string | null,
  ): Promise<ProjectSubscriptionResponse> {
    return this.request<ProjectSubscriptionResponse>(
      "PATCH",
      `/projects/${projectId}/subscription`,
      {
        json: {
          subscription_id: subscriptionId,
        },
      },
    );
  }

  async getProjectUsage(
    projectId: string,
    query: UsageQuery = {},
  ): Promise<ProjectUsageResponse> {
    return this.request<ProjectUsageResponse>(
      "GET",
      `/projects/${projectId}/usage${buildUsageQuery(query)}`,
    );
  }

  async getOrgUsage(query: UsageQuery = {}): Promise<OrgUsageResponse> {
    return this.request<OrgUsageResponse>(
      "GET",
      `/org/usage${buildUsageQuery(query)}`,
    );
  }

  async listProjectSessionSettings(
    projectId: string,
  ): Promise<ProjectSessionSettingsResponse> {
    return this.request<ProjectSessionSettingsResponse>(
      "GET",
      `/projects/${projectId}/session-settings`,
    );
  }

  async setProjectSessionSetting(
    projectId: string,
    key: ProjectSessionSettingKey,
    value: boolean | number | string | null,
  ): Promise<ProjectSessionSettingsResponse> {
    return this.request<ProjectSessionSettingsResponse>(
      "PATCH",
      `/projects/${projectId}/session-settings`,
      { json: { key, value } },
    );
  }

  async getProjectBillingSettings(
    projectId: string,
  ): Promise<ProjectBillingSettingsResponse> {
    return this.request<ProjectBillingSettingsResponse>(
      "GET",
      `/projects/${projectId}/billing-settings`,
    );
  }

  async updateProjectBillingSettings(
    projectId: string,
    patch: UpdateProjectBillingSettingsInput,
  ): Promise<ProjectBillingSettingsResponse> {
    return this.request<ProjectBillingSettingsResponse>(
      "PATCH",
      `/projects/${projectId}/billing-settings`,
      { json: patch },
    );
  }

  async listVoiceModels(): Promise<VoiceCatalogResponse> {
    return this.request<VoiceCatalogResponse>("GET", "/voice/models");
  }

  /** Lean VoiceThere STT/TTS catalog for interactive model selection. */
  async listSherpaModels(): Promise<SherpaModelsResponse> {
    return this.request<SherpaModelsResponse>("GET", "/voice/sherpa-models");
  }

  async getProjectVoiceSettings(
    projectId: string,
  ): Promise<ProjectVoiceSettings> {
    return this.request<ProjectVoiceSettings>(
      "GET",
      `/projects/${projectId}/voice-settings`,
    );
  }

  async updateProjectVoiceSettings(
    projectId: string,
    input: Partial<ProjectVoiceSettings> & {
      stt_provider: VoiceProviderId;
      tts_provider: VoiceProviderId;
      stt_model_id: string;
      tts_model_id: string;
    },
  ): Promise<ProjectVoiceSettings> {
    return this.request<ProjectVoiceSettings>(
      "PATCH",
      `/projects/${projectId}/voice-settings`,
      { json: input },
    );
  }

  async listProjectVoiceAdvancedSettings(
    projectId: string,
  ): Promise<ProjectVoiceAdvancedSettingsResponse> {
    return this.request<ProjectVoiceAdvancedSettingsResponse>(
      "GET",
      `/projects/${projectId}/voice-advanced-settings`,
    );
  }

  async setProjectVoiceAdvancedSetting(
    projectId: string,
    key: VoiceAdvancedSettingKey,
    value: boolean | number | string,
  ): Promise<ProjectVoiceAdvancedSettingsResponse> {
    return this.request<ProjectVoiceAdvancedSettingsResponse>(
      "PATCH",
      `/projects/${projectId}/voice-advanced-settings`,
      { json: { key, value } },
    );
  }

  async resetProjectVoiceAdvancedSettings(
    projectId: string,
  ): Promise<ProjectVoiceAdvancedSettingsResponse> {
    return this.request<ProjectVoiceAdvancedSettingsResponse>(
      "PATCH",
      `/projects/${projectId}/voice-advanced-settings`,
      { json: { reset: true } },
    );
  }

  async listApiKeys(): Promise<ApiKeyListResponse> {
    return this.request<ApiKeyListResponse>("GET", "/api-keys");
  }

  async createApiKey(input: CreateApiKeyInput): Promise<CreateApiKeyResponse> {
    return this.request<CreateApiKeyResponse>("POST", "/api-keys", {
      json: input,
    });
  }

  async revokeApiKey(id: string): Promise<ApiKeyEntry> {
    return this.request<ApiKeyEntry>("DELETE", `/api-keys/${id}`);
  }

  async listProjectSessions(
    projectId: string,
    options?: { start?: number; end?: number } & ProjectSessionListFilter,
  ): Promise<ProjectSessionListResponse> {
    const params = new URLSearchParams();
    if (options?.start != null) {
      params.set("start", String(options.start));
    }
    if (options?.end != null) {
      params.set("end", String(options.end));
    }
    if (options?.outcome) {
      params.set("outcome", options.outcome);
    }
    if (options?.reason) {
      params.set("reason", options.reason);
    }
    if (options?.from) {
      params.set("from", options.from);
    }
    if (options?.to) {
      params.set("to", options.to);
    }
    const query = params.toString();
    const path = `/projects/${projectId}/sessions${query ? `?${query}` : ""}`;
    return this.request<ProjectSessionListResponse>("GET", path);
  }

  async getProjectMetrics(
    projectId: string,
    range: MetricsRange = {},
  ): Promise<ProjectMetricsResponse> {
    return this.request<ProjectMetricsResponse>(
      "GET",
      `/projects/${projectId}/metrics${buildMetricsRangeSearch(range)}`,
    );
  }

  async getProjectSessionMetrics(
    projectId: string,
    range: MetricsRange = {},
  ): Promise<ProjectSessionMetricsResponse> {
    return this.request<ProjectSessionMetricsResponse>(
      "GET",
      `/projects/${projectId}/metrics/sessions${buildMetricsRangeSearch(range)}`,
    );
  }

  async getProjectAgentMetrics(
    projectId: string,
    range: MetricsRange = {},
  ): Promise<ProjectAgentMetricsResponse> {
    return this.request<ProjectAgentMetricsResponse>(
      "GET",
      `/projects/${projectId}/metrics/agent${buildMetricsRangeSearch(range)}`,
    );
  }

  async getProjectVoiceMetrics(
    projectId: string,
    range: MetricsRange = {},
  ): Promise<ProjectVoiceMetricsResponse> {
    return this.request<ProjectVoiceMetricsResponse>(
      "GET",
      `/projects/${projectId}/voice-metrics${buildMetricsRangeSearch(range)}`,
    );
  }

  async getProjectSession(
    projectId: string,
    orchestratorSessionId: string,
  ): Promise<ProjectSessionEntry> {
    return this.request<ProjectSessionEntry>(
      "GET",
      `/projects/${projectId}/sessions/${encodeURIComponent(orchestratorSessionId)}`,
    );
  }

  async getSessionRecording(
    projectId: string,
    orchestratorSessionId: string,
  ): Promise<SessionRecordingPlayPayload> {
    return this.request<SessionRecordingPlayPayload>(
      "GET",
      `/projects/${projectId}/sessions/${encodeURIComponent(orchestratorSessionId)}/recording`,
    );
  }

  async deleteSessionRecording(
    projectId: string,
    orchestratorSessionId: string,
  ): Promise<void> {
    await this.request<Record<string, never>>(
      "DELETE",
      `/projects/${projectId}/sessions/${encodeURIComponent(orchestratorSessionId)}/recording`,
    );
  }

  async listProjectLogs(
    projectId: string,
    query: ListAgentLogsQuery = {},
  ): Promise<ProjectLogsResponse> {
    const params = buildAgentLogsSearchParams(query);
    return this.request<ProjectLogsResponse>(
      "GET",
      `/projects/${projectId}/logs?${params.toString()}`,
    );
  }

  async listSessionLogs(
    projectId: string,
    orchestratorSessionId: string,
    query: ListAgentLogsQuery = {},
  ): Promise<ProjectLogsResponse> {
    const params = buildAgentLogsSearchParams(query);
    return this.request<ProjectLogsResponse>(
      "GET",
      `/projects/${projectId}/sessions/${encodeURIComponent(orchestratorSessionId)}/logs?${params.toString()}`,
    );
  }

  async listProjectConversations(
    projectId: string,
    query: ListProjectConversationsQuery = {},
  ): Promise<ListProjectConversationsResponse> {
    const params = buildConversationSearchParams(query);
    const suffix = params.toString();
    return this.request<ListProjectConversationsResponse>(
      "GET",
      `/projects/${projectId}/conversation${suffix ? `?${suffix}` : ""}`,
    );
  }

  async getSessionConversation(
    projectId: string,
    orchestratorSessionId: string,
    options: { includeToolCalls?: boolean } = {},
  ): Promise<SessionConversationResponse> {
    const suffix = options.includeToolCalls ? "?include=tool_calls" : "";
    return this.request<SessionConversationResponse>(
      "GET",
      `/projects/${projectId}/sessions/${encodeURIComponent(orchestratorSessionId)}/conversation${suffix}`,
    );
  }

  async createConversationExport(
    projectId: string,
    body: CreateConversationExportBody,
  ): Promise<{ job_id: string }> {
    return this.request<{ job_id: string }>(
      "POST",
      `/projects/${projectId}/conversation/exports`,
      { json: body },
    );
  }

  async getConversationExport(
    projectId: string,
    jobId: string,
  ): Promise<ConversationExportJobResponse> {
    return this.request<ConversationExportJobResponse>(
      "GET",
      `/projects/${projectId}/conversation/exports/${encodeURIComponent(jobId)}`,
    );
  }

  async deleteMessagingConversation(
    projectId: string,
    channel: MessagingChannel,
    conversationId: string,
  ): Promise<DeleteMessagingConversationResponse> {
    return this.request<DeleteMessagingConversationResponse>(
      "DELETE",
      `/projects/${projectId}/channels/${channel}/conversations/${encodeURIComponent(conversationId)}`,
    );
  }

  async listVoiceUploads(
    projectId: string,
    query: { connection?: string; conversation?: string } = {},
  ): Promise<ListVoiceUploadsResponse> {
    const params = new URLSearchParams();
    if (query.connection) params.set("connection", query.connection);
    if (query.conversation) params.set("conversation", query.conversation);
    const qs = params.toString();
    return this.request<ListVoiceUploadsResponse>(
      "GET",
      `/projects/${projectId}/channels/telegram/voice-uploads${qs ? `?${qs}` : ""}`,
    );
  }

  async deleteConversationVoiceUploads(
    projectId: string,
    conversationId: string,
  ): Promise<VoiceUploadCounts> {
    return this.request<VoiceUploadCounts>(
      "DELETE",
      `/projects/${projectId}/channels/telegram/conversations/${encodeURIComponent(conversationId)}/voice-uploads`,
    );
  }

  async deleteContactVoiceUploads(
    projectId: string,
    contactId: string,
  ): Promise<VoiceUploadCounts> {
    return this.request<VoiceUploadCounts>(
      "DELETE",
      `/projects/${projectId}/contacts/${encodeURIComponent(contactId)}/voice-uploads`,
    );
  }

  async deleteVoiceUpload(
    projectId: string,
    objectName: string,
    options: { force?: boolean } = {},
  ): Promise<VoiceUploadCounts> {
    return this.request<VoiceUploadCounts>(
      "DELETE",
      `/projects/${projectId}/channels/telegram/voice-uploads/${encodeURIComponent(objectName)}${options.force ? "?force=true" : ""}`,
    );
  }

  async deleteUnreferencedVoiceUploads(
    projectId: string,
    connectionId: string,
  ): Promise<VoiceUploadCounts> {
    return this.request<VoiceUploadCounts>(
      "DELETE",
      `/projects/${projectId}/channels/telegram/voice-uploads?unreferenced=true&connection=${encodeURIComponent(connectionId)}`,
    );
  }

  async sendWhatsappMessage(
    projectId: string,
    body: WhatsappSendRequest,
  ): Promise<WhatsappSendResponse> {
    return this.request<WhatsappSendResponse>(
      "POST",
      `/projects/${projectId}/channels/whatsapp/conversations`,
      { json: body },
    );
  }

  async cancelWhatsappMessage(
    projectId: string,
    messageId: string,
  ): Promise<void> {
    await this.request<unknown>(
      "DELETE",
      `/projects/${projectId}/channels/whatsapp/messages/${encodeURIComponent(messageId)}`,
    );
  }

  async getProjectWidget(
    projectId: string,
  ): Promise<ProjectWidgetConfigResponse> {
    return this.request<ProjectWidgetConfigResponse>(
      "GET",
      `/projects/${projectId}/widget`,
    );
  }

  async updateProjectWidgetDraft(
    projectId: string,
    draft: VoiceThereWidgetConfigV1,
  ): Promise<ProjectWidgetConfigResponse> {
    return this.request<ProjectWidgetConfigResponse>(
      "PUT",
      `/projects/${projectId}/widget`,
      { json: { draft } },
    );
  }

  async publishProjectWidget(
    projectId: string,
  ): Promise<ProjectWidgetConfigResponse> {
    return this.request<ProjectWidgetConfigResponse>(
      "POST",
      `/projects/${projectId}/widget/publish`,
      { json: {} },
    );
  }

  private async requestBinary(
    method: string,
    path: string,
  ): Promise<BinaryDownloadResult> {
    const url = new URL(
      path.replace(/^\//, ""),
      `${this.apiBase.replace(/\/$/, "")}/`,
    );
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
    };
    if (this.orgId && isUserApiKeyToken(this.apiKey)) {
      headers[USER_ORG_ID_HEADER] = this.orgId;
    }

    const pathWithQuery = `${url.pathname}${url.search}`;
    logVerbose(`${method} ${pathWithQuery}`);

    return withHttpRetries(
      async () => {
        const started = performance.now();
        const response = await fetch(url, { method, headers });
        logVerbose(
          `response: ${response.status} (${Math.round(performance.now() - started)}ms)`,
        );

        if (!response.ok) {
          const text = await response.text();
          if (shouldRetryHttpResponse(method, response.status, text)) {
            throw new RetryableHttpStatusError(response.status, text);
          }
          throwApiErrorFromResponse(
            method,
            url.pathname,
            response.status,
            text,
          );
        }

        const arrayBuffer = await response.arrayBuffer();
        const filename = parseContentDispositionFilename(
          response.headers.get("Content-Disposition"),
        );
        return { bytes: Buffer.from(arrayBuffer), filename };
      },
      {
        idempotent: isIdempotentHttpMethod(method),
        onRetry: ({ attempt, maxAttempts, delayMs, error }) => {
          logVerbose(
            `retrying after ${delayMs}ms (attempt ${attempt}/${maxAttempts}): ${formatHttpRetryLog(error)}`,
          );
        },
      },
    ).catch((error: unknown) => {
      if (error instanceof RetryableHttpStatusError) {
        throwApiErrorFromResponse(
          method,
          url.pathname,
          error.status,
          error.bodyText,
        );
      }
      throw error;
    });
  }

  private async request<T>(
    method: string,
    path: string,
    options?: {
      json?: unknown;
      body?: FormData;
    },
  ): Promise<T> {
    const url = new URL(
      path.replace(/^\//, ""),
      `${this.apiBase.replace(/\/$/, "")}/`,
    );
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.apiKey}`,
    };
    if (this.orgId && isUserApiKeyToken(this.apiKey)) {
      headers[USER_ORG_ID_HEADER] = this.orgId;
    }

    let body: BodyInit | undefined;
    if (options?.json !== undefined) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(options.json);
    } else if (options?.body) {
      body = options.body;
    }

    const pathWithQuery = `${url.pathname}${url.search}`;
    logVerbose(`${method} ${pathWithQuery}`);
    if (options?.json !== undefined) {
      logVerbose(`request body: ${JSON.stringify(options.json)}`);
    }
    if (options?.body instanceof FormData) {
      logVerbose("request body: multipart/form-data (bundle upload)");
    }

    return withHttpRetries(
      async () => {
        const started = performance.now();
        const response = await fetch(url, { method, headers, body });
        logVerbose(
          `response: ${response.status} (${Math.round(performance.now() - started)}ms)`,
        );
        const text = await response.text();

        if (
          !response.ok &&
          shouldRetryHttpResponse(method, response.status, text)
        ) {
          throw new RetryableHttpStatusError(response.status, text);
        }

        if (!response.ok) {
          throwApiErrorFromResponse(
            method,
            url.pathname,
            response.status,
            text,
          );
        }

        const payload = parseJsonResponseBody<T>(
          method,
          url.pathname,
          response.status,
          text,
        );
        return (payload ?? ({} as T)) as T;
      },
      {
        idempotent: isIdempotentHttpMethod(method),
        onRetry: ({ attempt, maxAttempts, delayMs, error }) => {
          logVerbose(
            `retrying after ${delayMs}ms (attempt ${attempt}/${maxAttempts}): ${formatHttpRetryLog(error)}`,
          );
        },
      },
    ).catch((error: unknown) => {
      if (error instanceof RetryableHttpStatusError) {
        throwApiErrorFromResponse(
          method,
          url.pathname,
          error.status,
          error.bodyText,
        );
      }
      throw error;
    });
  }
}

export function createApi(
  apiKey: string,
  apiBase: string,
  options?: VoicethereApiOptions,
): VoicethereApi {
  return new VoicethereApi(apiKey, apiBase, options);
}
