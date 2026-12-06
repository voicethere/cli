import { logStep } from "../../../lib/command-log.js";
import { requireCredentials } from "../../../lib/config.js";
import { createApiFromCredentials } from "../../../lib/control-plane-auth.js";
import { requireProjectId } from "../../../lib/project-config.js";

interface ProjectOption {
  projectId?: string;
}

const SCOPE_PATTERN = /^@[a-z0-9][a-z0-9._-]*$/;
const RESERVED_SCOPES = ["@voicethere", "@node-webrtc-rust", "@jsr"];

async function context(options: ProjectOption) {
  const projectId = options.projectId?.trim() || (await requireProjectId());
  const credentials = await requireCredentials();
  return { projectId, api: createApiFromCredentials(credentials) };
}

function checkScope(raw: string): string {
  const scope = raw.trim();
  if (!scope.startsWith("@")) {
    throw new Error(
      `scope must start with @ (for example @acme), got "${scope}"`,
    );
  }
  if (!SCOPE_PATTERN.test(scope)) {
    throw new Error(
      "scope must be lowercase and use only letters, digits, '.', '_' or '-' after the @",
    );
  }
  if (RESERVED_SCOPES.includes(scope)) {
    throw new Error(`scope ${scope} is reserved and cannot be mapped`);
  }
  return scope;
}

export async function runNpmRegistriesList(
  options: ProjectOption & { json?: boolean } = {},
): Promise<void> {
  const { projectId, api } = await context(options);
  logStep(`Listing npm registry mappings for project ${projectId}`);
  const result = await api.listNpmRegistries(projectId);
  if (options.json) {
    console.log(JSON.stringify(result, null, 2));
    return;
  }
  if (result.registries.length === 0) {
    console.log("No npm registry mappings.");
    return;
  }
  for (const entry of result.registries) {
    const extraHosts =
      entry.extraHosts.length > 0 ? entry.extraHosts.join(",") : "none";
    console.log(
      `${entry.scope}\t${entry.registryUrl}\t${extraHosts}\t${entry.tokenSecretName ?? "none"}\t${entry.updatedAt}`,
    );
  }
}

export interface NpmRegistriesSetOptions extends ProjectOption {
  scope: string;
  url?: string;
  extraHost?: string[];
  tokenSecret?: string;
  json?: boolean;
}

export async function runNpmRegistriesSet(
  options: NpmRegistriesSetOptions,
): Promise<void> {
  const scope = checkScope(options.scope);
  const url = options.url?.trim();
  if (!url) throw new Error("--url is required");
  if (!url.startsWith("https://")) {
    throw new Error("--url must start with https://");
  }
  const input: {
    registryUrl: string;
    extraHosts?: string[];
    tokenSecretName?: string;
  } = { registryUrl: url };
  if (options.extraHost && options.extraHost.length > 0) {
    input.extraHosts = options.extraHost.map((h) => h.trim());
  }
  const tokenSecret = options.tokenSecret?.trim();
  if (tokenSecret) input.tokenSecretName = tokenSecret;
  const { projectId, api } = await context(options);
  logStep(`Saving npm registry mapping ${scope} for project ${projectId}`);
  const saved = await api.putNpmRegistry(projectId, scope, input);
  if (options.json) {
    console.log(JSON.stringify(saved, null, 2));
    return;
  }
  console.log(`Saved npm registry mapping ${scope}`);
}

export async function runNpmRegistriesDelete(
  options: ProjectOption & { scope: string },
): Promise<void> {
  const scope = options.scope.trim();
  if (!scope.startsWith("@")) {
    throw new Error(
      `scope must start with @ (for example @acme), got "${scope}"`,
    );
  }
  const { projectId, api } = await context(options);
  logStep(`Deleting npm registry mapping ${scope} from project ${projectId}`);
  await api.deleteNpmRegistry(projectId, scope);
  console.log(`Deleted npm registry mapping ${scope}`);
}
