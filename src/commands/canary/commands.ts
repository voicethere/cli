import type {
  CanaryView,
  DeploymentMetricsRow,
  PatchCanaryInput,
} from "../../lib/api.js";
import {
  buildCanarySettings,
  parseCanaryPods,
  type CanaryFlagInput,
  parseMinSessions,
  parseRatePct,
} from "../../lib/canary-options.js";
import { logStep } from "../../lib/command-log.js";
import { requireCredentials } from "../../lib/config.js";
import { createApiFromCredentials } from "../../lib/control-plane-auth.js";
import { requireProjectId } from "../../lib/project-config.js";
import { isInteractive, promptYesNo } from "../../lib/prompt.js";

interface ProjectOption {
  projectId?: string;
}

async function connect(options: ProjectOption) {
  const projectId = options.projectId?.trim() || (await requireProjectId());
  const api = createApiFromCredentials(await requireCredentials());
  return { projectId, api };
}

const END_REASON_TEXT: Record<string, string> = {
  canary_flow_error_rate:
    "flow error rate above the limit (aborted automatically)",
};

function flowCheckText(canary: CanaryView): string {
  const limit = canary.max_flow_error_rate_pct;
  if (limit === null || limit === undefined) return "off";
  return canary.flow_error_rate_mode === "absolute"
    ? `on (abort above ${limit}% of flow calls with errors)`
    : `on (abort more than ${limit} points above the stable build)`;
}

/** One line per build: the rate, or "No flow calls" when the build had none (never 0%). */
export function formatFlowErrors(
  label: string,
  row: DeploymentMetricsRow | undefined,
): string[] {
  const head = `  ${label}`.padEnd(18);
  const rate = row?.flow_error_rate_pct;
  if (!row || rate === null || rate === undefined || !row.flow_sessions) {
    return [`${head}No flow calls`];
  }
  const top = row.top_flow_error_codes?.[0];
  const topText = top ? `, top code ${top.code} (${top.count})` : "";
  return [
    `${head}${rate}% (${row.sessions_with_flow_errors ?? 0} of ${row.flow_sessions} flow calls with errors${topText})`,
  ];
}

export function formatCanaryView(canary: CanaryView): string[] {
  const routing =
    canary.routing_mode === "customer_context"
      ? `customer-context (field: ${canary.routing_context_field ?? "-"})`
      : "round-robin";
  const autoAbort = canary.auto_abort_enabled
    ? `on (abort above ${canary.max_failure_rate_pct}% failures, after ${canary.min_sessions} sessions)`
    : `off (rate ${canary.max_failure_rate_pct}%, min sessions ${canary.min_sessions})`;
  const lines = [
    `Canary status: ${canary.status}`,
    `  stable build:   ${canary.stable_build_id}`,
    `  canary build:   ${canary.canary_build_id}`,
    `  canary pods:    ${canary.canary_pods} of ${canary.plan_max_pods}`,
    `  traffic share:  ${canary.traffic_share_pct}%`,
    `  routing:        ${routing}`,
    `  auto-abort:     ${autoAbort}`,
    `  flow errors:    ${flowCheckText(canary)}`,
    `  started at:     ${canary.started_at}`,
  ];
  if (canary.ended_at) {
    lines.push(`  ended at:       ${canary.ended_at}`);
  }
  if (canary.end_reason) {
    lines.push(
      `  end reason:     ${END_REASON_TEXT[canary.end_reason] ?? canary.end_reason}`,
    );
  }
  return lines;
}

/** The platform rejects metrics windows over 31 days. */
const FLOW_WINDOW_MAX_MS = 30 * 86_400_000;

async function flowErrorLines(
  api: Awaited<ReturnType<typeof connect>>["api"],
  projectId: string,
  canary: CanaryView,
): Promise<string[]> {
  try {
    const to = canary.ended_at ?? new Date().toISOString();
    const earliest = Date.parse(to) - FLOW_WINDOW_MAX_MS;
    const clamped = Date.parse(canary.started_at) < earliest;
    const metrics = await api.getDeploymentMetrics(projectId, {
      from: clamped ? new Date(earliest).toISOString() : canary.started_at,
      to,
    });
    const byBuild = (id: string) =>
      metrics.deployments.find((d) => d.build_id === id);
    return [
      `Flow errors since the canary started${clamped ? " (last 30 days)" : ""}:`,
      ...formatFlowErrors("canary", byBuild(canary.canary_build_id)),
      ...formatFlowErrors("stable", byBuild(canary.stable_build_id)),
    ];
  } catch {
    return ["Flow errors: could not be read right now."];
  }
}

export interface CanaryStatusOptions extends ProjectOption {
  json?: boolean;
}

export async function runCanaryStatus(
  options: CanaryStatusOptions = {},
): Promise<void> {
  const { projectId, api } = await connect(options);
  logStep(`Reading canary for project ${projectId}`);
  const result = await api.getCanary(projectId);
  if (options.json) {
    console.log(
      JSON.stringify(
        {
          ...result,
          previous_version_draining: result.previous_version_draining ?? null,
        },
        null,
        2,
      ),
    );
    return;
  }
  if (!result.canary) {
    console.log("No canary deployment.");
    console.log(`  plan max pods: ${result.plan_max_pods}`);
  } else {
    for (const line of formatCanaryView(result.canary)) {
      console.log(line);
    }
    for (const line of await flowErrorLines(api, projectId, result.canary)) {
      console.log(line);
    }
  }
  if (typeof result.previous_version_draining === "boolean") {
    console.log(
      `Previous version: ${result.previous_version_draining ? "finishing its calls" : "stopped"}`,
    );
  }
}

export interface CanarySetOptions
  extends
    ProjectOption,
    Pick<
      CanaryFlagInput,
      "routing" | "contextField" | "maxFlowErrorRate" | "flowErrorMode"
    > {
  pods?: string;
}

export async function runCanarySet(options: CanarySetOptions): Promise<void> {
  const body: PatchCanaryInput = {
    ...(options.pods !== undefined
      ? { canary_pods: parseCanaryPods(options.pods) }
      : {}),
    ...buildCanarySettings(
      {
        routing: options.routing,
        contextField: options.contextField,
        maxFlowErrorRate: options.maxFlowErrorRate,
        flowErrorMode: options.flowErrorMode,
      },
      { allowFlowErrorOff: true },
    ),
  };
  if (Object.keys(body).length === 0) {
    throw new Error(
      "Provide --pods, --routing, --max-flow-error-rate or --flow-error-mode to change.",
    );
  }
  const { projectId, api } = await connect(options);
  logStep("Updating canary");
  const { canary } = await api.patchCanary(projectId, body);
  for (const line of formatCanaryView(canary)) {
    console.log(line);
  }
}

export interface CanaryAutoAbortOptions extends ProjectOption {
  rate?: string;
  minSessions?: string;
  off?: boolean;
}

export async function runCanaryAutoAbort(
  options: CanaryAutoAbortOptions,
): Promise<void> {
  let body: PatchCanaryInput;
  if (options.off) {
    if (options.rate !== undefined || options.minSessions !== undefined) {
      throw new Error("--off cannot be combined with --rate or --min-sessions");
    }
    body = { auto_abort_enabled: false };
  } else {
    if (options.rate === undefined || options.minSessions === undefined) {
      throw new Error("Pass --rate and --min-sessions, or --off.");
    }
    body = {
      auto_abort_enabled: true,
      max_failure_rate_pct: parseRatePct("--rate", options.rate),
      min_sessions: parseMinSessions("--min-sessions", options.minSessions),
    };
  }
  const { projectId, api } = await connect(options);
  logStep("Updating canary auto-abort");
  const { canary } = await api.patchCanary(projectId, body);
  for (const line of formatCanaryView(canary)) {
    console.log(line);
  }
}

export interface CanaryActionOptions extends ProjectOption {
  yes?: boolean;
}

async function confirm(
  options: CanaryActionOptions,
  question: string,
  verb: string,
) {
  if (options.yes) return;
  if (!isInteractive()) {
    throw new Error(
      `Refusing to ${verb} without confirmation. Re-run in a TTY or pass --yes.`,
    );
  }
  if (!(await promptYesNo(question))) {
    throw new Error("Cancelled.");
  }
}

export async function runCanaryPromote(
  options: CanaryActionOptions = {},
): Promise<void> {
  await confirm(
    options,
    "Promote the canary? All new sessions move to the canary build.",
    "promote the canary",
  );
  const { projectId, api } = await connect(options);
  logStep("Promoting canary");
  const result = await api.promoteCanary(projectId);
  console.log(
    result.already_done
      ? "Canary was already promoted."
      : "Canary promoted. New sessions run on the canary build.",
  );
  console.log(`  stable build: ${result.canary.canary_build_id}`);
}

export async function runCanaryAbort(
  options: CanaryActionOptions = {},
): Promise<void> {
  await confirm(
    options,
    "Abort the canary? New sessions go back to the stable build; calls in progress finish.",
    "abort the canary",
  );
  const { projectId, api } = await connect(options);
  logStep("Aborting canary");
  const result = await api.abortCanary(projectId);
  console.log(
    result.already_done
      ? "Canary was already aborted."
      : "Canary aborted. New sessions run on the stable build.",
  );
  console.log(`  stable build: ${result.canary.stable_build_id}`);
}
