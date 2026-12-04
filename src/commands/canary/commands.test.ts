import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  runCanaryAbort,
  runCanaryAutoAbort,
  runCanaryPromote,
  runCanarySet,
  runCanaryStatus,
} from "./commands.js";

const api = {
  getCanary: vi.fn(),
  patchCanary: vi.fn(),
  promoteCanary: vi.fn(),
  abortCanary: vi.fn(),
  getDeploymentMetrics: vi.fn(),
};
const isInteractive = vi.fn(() => false);
const promptYesNo = vi.fn();

vi.mock("../../lib/control-plane-auth.js", () => ({
  createApiFromCredentials: vi.fn(() => api),
}));
vi.mock("../../lib/config.js", () => ({
  requireCredentials: vi.fn(async () => ({ api_key: "k", api_base: "b" })),
}));
vi.mock("../../lib/project-config.js", () => ({
  requireProjectId: vi.fn(async () => "proj-1"),
}));
vi.mock("../../lib/prompt.js", () => ({
  isInteractive: () => isInteractive(),
  promptYesNo: (...a: unknown[]) => promptYesNo(...a),
}));

const view = {
  id: "c1",
  status: "active",
  stable_build_id: "stable-build",
  canary_build_id: "canary-build",
  canary_pods: 1,
  plan_max_pods: 3,
  traffic_share_pct: 33.33,
  auto_abort_enabled: true,
  max_failure_rate_pct: 20,
  min_sessions: 25,
  max_flow_error_rate_pct: null,
  flow_error_rate_mode: "delta_vs_stable",
  routing_mode: "customer_context",
  routing_context_field: "tier",
  started_at: "2026-10-24T10:00:00Z",
  ended_at: null,
  end_reason: null,
};

let out: string[];

beforeEach(() => {
  Object.values(api).forEach((m) => m.mockReset());
  isInteractive.mockReturnValue(false);
  promptYesNo.mockReset();
  out = [];
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => {
    out.push(a.join(" "));
  });
  api.patchCanary.mockResolvedValue({ canary: view });
  api.promoteCanary.mockResolvedValue({
    promoted: true,
    already_done: false,
    canary: view,
  });
  api.abortCanary.mockResolvedValue({
    aborted: true,
    already_done: false,
    canary: view,
  });
});

const flowRow = (build_id: string, over: Record<string, unknown> = {}) => ({
  build_id,
  sessions: 40,
  failed: 1,
  failure_rate: 2.5,
  top_failure_keys: [],
  flow_sessions: 20,
  sessions_with_flow_errors: 3,
  flow_error_rate_pct: 15,
  flow_errors_total: 5,
  flow_errors_unhandled_total: 1,
  top_flow_error_codes: [{ code: "HTTP_TIMEOUT", count: 4 }],
  build: null,
  ...over,
});

describe("canary status flow errors", () => {
  const response = {
    canary: view,
    live: null,
    plan_max_pods: 3,
    pod_options: [],
  };

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-25T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("prints canary and stable rates with the top code", async () => {
    api.getCanary.mockResolvedValue(response);
    api.getDeploymentMetrics.mockResolvedValue({
      project_id: "proj-1",
      from: "a",
      to: "b",
      deployments: [
        flowRow("canary-build"),
        flowRow("stable-build", {
          flow_error_rate_pct: 2,
          sessions_with_flow_errors: 1,
          flow_sessions: 50,
          top_flow_error_codes: [{ code: "HTTP_503", count: 1 }],
        }),
      ],
    });
    await runCanaryStatus({});
    const text = out.join("\n");
    expect(api.getDeploymentMetrics).toHaveBeenCalledWith(
      "proj-1",
      expect.objectContaining({ from: "2026-10-24T10:00:00Z" }),
    );
    expect(text).toContain("flow errors:    off");
    expect(text).toContain(
      "canary          15% (3 of 20 flow calls with errors, top code HTTP_TIMEOUT (4))",
    );
    expect(text).toContain(
      "stable          2% (1 of 50 flow calls with errors, top code HTTP_503 (1))",
    );
  });

  it("prints No flow calls, never 0%, for a build without flow calls", async () => {
    api.getCanary.mockResolvedValue(response);
    api.getDeploymentMetrics.mockResolvedValue({
      project_id: "proj-1",
      from: "a",
      to: "b",
      deployments: [
        flowRow("canary-build", {
          flow_sessions: 0,
          sessions_with_flow_errors: 0,
          flow_error_rate_pct: null,
          top_flow_error_codes: [],
        }),
      ],
    });
    await runCanaryStatus({});
    const text = out.join("\n");
    expect(text).toContain("canary          No flow calls");
    expect(text).toContain("stable          No flow calls");
    expect(text).not.toMatch(/(canary|stable)\s+0%/);
  });

  it("still prints the canary when the metrics read fails", async () => {
    api.getCanary.mockResolvedValue(response);
    api.getDeploymentMetrics.mockRejectedValue(new Error("boom"));
    await runCanaryStatus({});
    const text = out.join("\n");
    expect(text).toContain("canary-build");
    expect(text).toContain("could not be read");
  });

  it("shows the check settings and a readable abort reason", async () => {
    api.getCanary.mockResolvedValue({
      ...response,
      canary: {
        ...view,
        status: "auto_aborted",
        max_flow_error_rate_pct: 5,
        end_reason: "canary_flow_error_rate",
        ended_at: "2026-10-24T11:00:00Z",
      },
    });
    api.getDeploymentMetrics.mockResolvedValue({ deployments: [] });
    await runCanaryStatus({});
    const text = out.join("\n");
    expect(text).toContain(
      "on (abort more than 5 points above the stable build)",
    );
    expect(text).toContain("flow error rate above the limit");
    expect(text).not.toContain("canary_flow_error_rate");
  });

  it("clamps the metrics window to 30 days for an old canary", async () => {
    vi.setSystemTime(new Date("2026-12-04T10:00:00Z"));
    api.getCanary.mockResolvedValue(response);
    api.getDeploymentMetrics.mockResolvedValue({ deployments: [] });
    await runCanaryStatus({});
    expect(api.getDeploymentMetrics).toHaveBeenCalledWith("proj-1", {
      from: "2026-11-04T10:00:00.000Z",
      to: "2026-12-04T10:00:00.000Z",
    });
    expect(out.join("\n")).toContain("(last 30 days)");
  });

  it("uses started_at with no note for a young canary", async () => {
    api.getCanary.mockResolvedValue(response);
    api.getDeploymentMetrics.mockResolvedValue({ deployments: [] });
    await runCanaryStatus({});
    expect(api.getDeploymentMetrics).toHaveBeenCalledWith(
      "proj-1",
      expect.objectContaining({ from: view.started_at }),
    );
    expect(out.join("\n")).not.toContain("(last 30 days)");
  });

  it("shows the absolute mode and off", async () => {
    api.getCanary.mockResolvedValue({
      ...response,
      canary: {
        ...view,
        max_flow_error_rate_pct: 8,
        flow_error_rate_mode: "absolute",
      },
    });
    api.getDeploymentMetrics.mockResolvedValue({ deployments: [] });
    await runCanaryStatus({});
    expect(out.join("\n")).toContain(
      "abort above 8% of flow calls with errors",
    );
  });
});

describe("canary set flow-error flags", () => {
  it("sends max_flow_error_rate_pct and flow_error_rate_mode", async () => {
    await runCanarySet({ maxFlowErrorRate: "5", flowErrorMode: "delta" });
    expect(api.patchCanary).toHaveBeenCalledWith("proj-1", {
      max_flow_error_rate_pct: 5,
      flow_error_rate_mode: "delta_vs_stable",
    });
  });

  it("maps absolute and accepts 0 and 100", async () => {
    await runCanarySet({ maxFlowErrorRate: "0", flowErrorMode: "absolute" });
    expect(api.patchCanary).toHaveBeenLastCalledWith("proj-1", {
      max_flow_error_rate_pct: 0,
      flow_error_rate_mode: "absolute",
    });
    await runCanarySet({ maxFlowErrorRate: "100" });
    expect(api.patchCanary).toHaveBeenLastCalledWith("proj-1", {
      max_flow_error_rate_pct: 100,
    });
  });

  it("changes only the mode", async () => {
    await runCanarySet({ flowErrorMode: "absolute" });
    expect(api.patchCanary).toHaveBeenCalledWith("proj-1", {
      flow_error_rate_mode: "absolute",
    });
  });

  it("off clears the check with null", async () => {
    await runCanarySet({ maxFlowErrorRate: "off" });
    expect(api.patchCanary).toHaveBeenCalledWith("proj-1", {
      max_flow_error_rate_pct: null,
    });
  });

  it.each([
    [{ maxFlowErrorRate: "-1" }, /from 0 to 100/],
    [{ maxFlowErrorRate: "100.5" }, /from 0 to 100/],
    [{ maxFlowErrorRate: "NaN" }, /from 0 to 100/],
    [{ maxFlowErrorRate: "abc" }, /from 0 to 100/],
    [{ maxFlowErrorRate: "" }, /from 0 to 100/],
    [{ flowErrorMode: "relative" }, /Use absolute or delta/],
    [{ flowErrorMode: "delta_vs_stable" }, /Use absolute or delta/],
  ])("rejects %j without a request", async (options, message) => {
    await expect(runCanarySet(options)).rejects.toThrow(message);
    expect(api.patchCanary).not.toHaveBeenCalled();
  });
});

describe("canary status", () => {
  it("prints every field", async () => {
    api.getCanary.mockResolvedValue({
      canary: view,
      live: null,
      plan_max_pods: 3,
      pod_options: [1, 2],
    });
    await runCanaryStatus({});
    const text = out.join("\n");
    for (const expected of [
      "stable-build",
      "canary-build",
      "1 of 3",
      "33.33%",
      "customer-context (field: tier)",
      "on (abort above 20% failures, after 25 sessions)",
      "active",
      "2026-10-24T10:00:00Z",
    ]) {
      expect(text).toContain(expected);
    }
  });

  it("prints auto-abort off and round-robin", async () => {
    api.getCanary.mockResolvedValue({
      canary: {
        ...view,
        auto_abort_enabled: false,
        routing_mode: "round_robin",
        routing_context_field: null,
      },
      live: null,
      plan_max_pods: 3,
      pod_options: [],
    });
    await runCanaryStatus({});
    const text = out.join("\n");
    expect(text).toContain("round-robin");
    expect(text).toContain("off (rate 20%, min sessions 25)");
  });

  it("--json prints the response", async () => {
    const response = {
      canary: view,
      live: null,
      plan_max_pods: 3,
      pod_options: [1],
    };
    api.getCanary.mockResolvedValue(response);
    await runCanaryStatus({ json: true });
    expect(JSON.parse(out.join("\n"))).toEqual({
      ...response,
      previous_version_draining: null,
    });
  });

  it.each([
    [true, "Previous version: finishing its calls"],
    [false, "Previous version: stopped"],
  ])("prints the previous version state %s", async (draining, line) => {
    api.getCanary.mockResolvedValue({
      canary: view,
      live: null,
      plan_max_pods: 3,
      pod_options: [1],
      previous_version_draining: draining,
    });
    await runCanaryStatus({});
    expect(out.join("\n")).toContain(line);
  });

  it("prints the previous version state without a canary", async () => {
    api.getCanary.mockResolvedValue({
      canary: null,
      live: null,
      plan_max_pods: 3,
      pod_options: [],
      previous_version_draining: true,
    });
    await runCanaryStatus({});
    const text = out.join("\n");
    expect(text).toContain("No canary deployment");
    expect(text).toContain("Previous version: finishing its calls");
  });

  it("omits the previous version line when the state is unknown", async () => {
    api.getCanary.mockResolvedValue({
      canary: view,
      live: null,
      plan_max_pods: 3,
      pod_options: [1],
    });
    await runCanaryStatus({});
    expect(out.join("\n")).not.toContain("Previous version");
  });

  it("--json includes previous_version_draining", async () => {
    api.getCanary.mockResolvedValue({
      canary: view,
      live: null,
      plan_max_pods: 3,
      pod_options: [1],
      previous_version_draining: true,
    });
    await runCanaryStatus({ json: true });
    expect(JSON.parse(out.join("\n")).previous_version_draining).toBe(true);
  });

  it("says so when there is no canary", async () => {
    api.getCanary.mockResolvedValue({
      canary: null,
      live: null,
      plan_max_pods: 3,
      pod_options: [],
    });
    await runCanaryStatus({});
    expect(out.join("\n")).toContain("No canary deployment");
  });
});

describe("canary set", () => {
  it("PATCHes pods and routing", async () => {
    await runCanarySet({
      pods: "2",
      routing: "customer-context",
      contextField: "tier",
    });
    expect(api.patchCanary).toHaveBeenCalledWith("proj-1", {
      canary_pods: 2,
      routing_mode: "customer_context",
      routing_context_field: "tier",
    });
  });

  it.each([
    [{}, /Provide --pods, --routing/],
    [{ pods: "x" }, /--canary-pods must be/],
    [{ routing: "customer-context" }, /--context-field is required/],
    [{ pods: "1", contextField: "a" }, /only be used with/],
  ])("rejects %j without a request", async (options, message) => {
    await expect(runCanarySet(options)).rejects.toThrow(message);
    expect(api.patchCanary).not.toHaveBeenCalled();
  });
});

describe("canary auto-abort", () => {
  it("sets rate and min sessions", async () => {
    await runCanaryAutoAbort({ rate: "12.5", minSessions: "40" });
    expect(api.patchCanary).toHaveBeenCalledWith("proj-1", {
      auto_abort_enabled: true,
      max_failure_rate_pct: 12.5,
      min_sessions: 40,
    });
  });

  it("--off disables it", async () => {
    await runCanaryAutoAbort({ off: true });
    expect(api.patchCanary).toHaveBeenCalledWith("proj-1", {
      auto_abort_enabled: false,
    });
  });

  it.each([
    [{}, /--rate and --min-sessions, or --off/],
    [{ rate: "10" }, /--rate and --min-sessions, or --off/],
    [{ off: true, rate: "10" }, /cannot be combined/],
    [{ rate: "0", minSessions: "5" }, /greater than 0/],
    [{ rate: "10", minSessions: "0" }, /whole number/],
  ])("rejects %j without a request", async (options, message) => {
    await expect(runCanaryAutoAbort(options)).rejects.toThrow(message);
    expect(api.patchCanary).not.toHaveBeenCalled();
  });
});

describe("canary promote and abort confirmation", () => {
  it("--yes skips the prompt", async () => {
    await runCanaryPromote({ yes: true });
    await runCanaryAbort({ yes: true });
    expect(promptYesNo).not.toHaveBeenCalled();
    expect(api.promoteCanary).toHaveBeenCalledWith("proj-1");
    expect(api.abortCanary).toHaveBeenCalledWith("proj-1");
  });

  it("asks in a terminal and proceeds on yes", async () => {
    isInteractive.mockReturnValue(true);
    promptYesNo.mockResolvedValue(true);
    await runCanaryPromote({});
    expect(promptYesNo).toHaveBeenCalledTimes(1);
    expect(api.promoteCanary).toHaveBeenCalled();
  });

  it("does nothing when the answer is no", async () => {
    isInteractive.mockReturnValue(true);
    promptYesNo.mockResolvedValue(false);
    await expect(runCanaryAbort({})).rejects.toThrow(/Cancelled/);
    expect(api.abortCanary).not.toHaveBeenCalled();
  });

  it("refuses without --yes when not interactive", async () => {
    await expect(runCanaryPromote({})).rejects.toThrow(/pass --yes/);
    await expect(runCanaryAbort({})).rejects.toThrow(/pass --yes/);
    expect(api.promoteCanary).not.toHaveBeenCalled();
    expect(api.abortCanary).not.toHaveBeenCalled();
  });
});
