import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

export type AgentVersionWarningLevel = "outdated" | "unsupported";

/** Optional field the API adds to save, upload and deploy responses. */
export interface AgentVersionWarning {
  level: AgentVersionWarningLevel;
  resolved_version: string;
  latest_version: string;
  required_version: string | null;
  message: string;
}

export interface WithAgentVersionWarning {
  agent_version_warning?: AgentVersionWarning | null;
}

/**
 * Version of `@voicethere/agent` installed in `node_modules`, found by walking up from `startDir`.
 * Returns null when it is missing or unreadable. Never throws.
 */
export async function findInstalledAgentVersion(
  startDir: string,
): Promise<string | null> {
  try {
    let dir = resolve(startDir);
    for (;;) {
      try {
        const raw = await readFile(
          join(dir, "node_modules", "@voicethere", "agent", "package.json"),
          "utf8",
        );
        const version = (JSON.parse(raw) as { version?: unknown }).version;
        if (typeof version === "string" && version.length > 0) return version;
        return null;
      } catch {
        // not in this directory: keep walking up
      }
      const parent = dirname(dir);
      if (parent === dir) return null;
      dir = parent;
    }
  } catch {
    return null;
  }
}

/** Print the API's agent version warning to stderr. Missing, null or malformed field prints nothing. */
export function printAgentVersionWarning(response: unknown): void {
  if (typeof response !== "object" || response === null) return;
  const warning = (response as WithAgentVersionWarning).agent_version_warning;
  if (typeof warning !== "object" || warning === null) return;
  const message = warning.message;
  if (typeof message !== "string" || message.length === 0) return;
  const prefix =
    warning.level === "unsupported"
      ? "[voicethere] Warning: "
      : "[voicethere] Hint: ";
  console.error(prefix + message);
}
