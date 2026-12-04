import {
  templateDevDependencies,
  templateScripts,
  templateNpmDependencies,
} from "./project-templates.js";

/** Customer workspace pin — may differ from the CLI runtime `@voicethere/agent` dependency. */
export const CUSTOMER_AGENT_VERSION = "0.41.0";

export interface BuildCustomerPackageJsonOptions {
  templateId: string;
  /** Agent entry relative to project root (e.g. `echo/agent.ts`, `voice-showcase/agent.ts`). */
  entryPath: string;
  /** npm package `name` field — defaults to `voicethere-<templateId>`. */
  packageName?: string;
}

/**
 * Fixed scripts win: a template script with the same name is dropped.
 * Mirrors `mergeScripts` in `@voicethere/agent` (`src/templates/package-json.ts`,
 * covered by `test/template-package-json.test.ts`), which the agent package does not export.
 */
export function mergeScripts(
  fixed: Record<string, string>,
  templateScripts: Record<string, string> | undefined,
): Record<string, string> {
  return { ...templateScripts, ...fixed };
}

export function defaultCustomerPackageName(templateId: string): string {
  if (templateId === "blank") {
    return "voicethere-agent";
  }
  return `voicethere-${templateId}`;
}

export function buildCustomerPackageJson(
  options: BuildCustomerPackageJsonOptions,
): string {
  const { templateId, entryPath } = options;
  const name = options.packageName ?? defaultCustomerPackageName(templateId);
  const dependencies: Record<string, string> = {
    "@voicethere/agent": `^${CUSTOMER_AGENT_VERSION}`,
    ...templateNpmDependencies(templateId),
  };

  const devDependencies = templateDevDependencies(templateId);

  const pkg = {
    name,
    private: true,
    type: "module",
    dependencies,
    ...(Object.keys(devDependencies).length > 0 ? { devDependencies } : {}),
    scripts: mergeScripts(
      {
        build: `npx @voicethere/agent build --entry ${entryPath} --outfile dist/agent.js`,
        verify: `npx @voicethere/agent verify --entry ${entryPath} --outfile dist/agent.js`,
        "verify:start": `npx @voicethere/agent verify-start --entry ${entryPath} --outfile dist/agent.js`,
        upload: "voicethere build upload",
        deploy: "voicethere deploy --wait",
        "source:push": "voicethere source push",
        "source:pull": "voicethere source pull",
      },
      templateScripts(templateId),
    ),
  };

  return `${JSON.stringify(pkg, null, 2)}\n`;
}

export const CUSTOMER_GITIGNORE = `node_modules/
dist/
.test-logs/
`;
