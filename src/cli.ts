#!/usr/bin/env node

import { createRequire } from "node:module";
import { Command } from "commander";
import { runApiKeysCreate } from "./commands/api-keys/create.js";
import { runApiKeysList } from "./commands/api-keys/list.js";
import { runApiKeysRevoke } from "./commands/api-keys/revoke.js";
import { runWhatsappCancel } from "./commands/whatsapp/cancel.js";
import { runWhatsappSend } from "./commands/whatsapp/send.js";
import { runLogin } from "./commands/login.js";
import { runOrgsList } from "./commands/orgs/list.js";
import { runOrgsUse } from "./commands/orgs/use.js";
import {
  runOrgTransferOwnership,
  runOrgTransferOwnershipRequestCode,
} from "./commands/org/transfer-ownership.js";
import {
  runAccountDeletionConfirm,
  runAccountDeletionPreview,
  runAccountDeletionRequestCode,
} from "./commands/account/deletion.js";
import { runProjectsCreate } from "./commands/projects/create.js";
import { runProjectsDelete } from "./commands/projects/delete.js";
import { runProjectsEnvironmentDelete } from "./commands/projects/environment/delete.js";
import { runProjectsEnvironmentList } from "./commands/projects/environment/list.js";
import { runProjectsEnvironmentUpsert } from "./commands/projects/environment/upsert.js";
import { runProjectsEnvironmentView } from "./commands/projects/environment/view.js";
import { runProjectsSecretsCreate } from "./commands/projects/secrets/create.js";
import { runProjectsSecretsDelete } from "./commands/projects/secrets/delete.js";
import { runProjectsSecretsList } from "./commands/projects/secrets/list.js";
import { runServicesBuild } from "./commands/services/build.js";
import {
  runProjectsServicesDelete,
  runProjectsServicesList,
  runProjectsServicesRotateToken,
  runProjectsServicesSet,
  runProjectsServicesShow,
} from "./commands/projects/services/commands.js";
import {
  runNpmRegistriesDelete,
  runNpmRegistriesList,
  runNpmRegistriesSet,
} from "./commands/projects/npm-registries/commands.js";
import {
  runRegistryCredentialsDelete,
  runRegistryCredentialsList,
  runRegistryCredentialsSet,
} from "./commands/projects/registry-credentials/commands.js";
import { runProjectsSettingsList } from "./commands/projects/settings/list.js";
import { runProjectsSettingsSet } from "./commands/projects/settings/set.js";
import { runProjectsSubscriptionList } from "./commands/projects/subscription/list.js";
import { runProjectsSubscriptionSet } from "./commands/projects/subscription/set.js";
import { runProjectsSubscriptionShow } from "./commands/projects/subscription/show.js";
import { runProjectsUsageShow } from "./commands/projects/usage/show.js";
import { runProjectsSessionSettingsList } from "./commands/projects/session-settings/list.js";
import { runProjectsSessionSettingsSet } from "./commands/projects/session-settings/set.js";
import { runProjectsBillingSettingsList } from "./commands/projects/billing-settings/list.js";
import { runProjectsBillingSettingsSet } from "./commands/projects/billing-settings/set.js";
import { runProjectsLogsList } from "./commands/projects/logs/list.js";
import { runProjectsMetricsAgent } from "./commands/projects/metrics/agent.js";
import { runProjectsMetricsOverview } from "./commands/projects/metrics/overview.js";
import { runProjectsMetricsSessions } from "./commands/projects/metrics/sessions.js";
import { runProjectsMetricsVoice } from "./commands/projects/metrics/voice.js";
import {
  runProjectsConversationExport,
  runProjectsConversationGet,
  runProjectsConversationList,
  runProjectsConversationSearch,
} from "./commands/projects/conversation/commands.js";
import { runProjectsConversationDelete } from "./commands/projects/conversation/delete.js";
import {
  runVoiceUploadsDelete,
  runVoiceUploadsList,
} from "./commands/projects/voice-uploads/commands.js";
import {
  runProjectsWidgetDeploy,
  runProjectsWidgetSet,
  runProjectsWidgetShow,
} from "./commands/projects/widget/commands.js";
import {
  formatSessionSettingsGroupHelp,
  sessionSettingNamesHelp,
} from "./commands/projects/session-settings/defs.js";
import {
  billingSettingNamesHelp,
  formatBillingSettingsGroupHelp,
} from "./commands/projects/billing-settings/defs.js";
import { runProjectsVoiceCatalog } from "./commands/projects/voice/catalog.js";
import { runProjectsVoiceShow } from "./commands/projects/voice/show.js";
import {
  runProjectsVoiceSet,
  type ProjectsVoiceSetOptions,
} from "./commands/projects/voice/set.js";
import { runProjectsVoiceAdvancedList } from "./commands/projects/voice-advanced/list.js";
import {
  runProjectsVoiceAdvancedReset,
  runProjectsVoiceAdvancedSet,
} from "./commands/projects/voice-advanced/set.js";
import {
  formatVoiceAdvancedSettingsGroupHelp,
  voiceAdvancedSettingNamesHelp,
} from "./commands/projects/voice-advanced/definitions.js";
import { runProjectsList } from "./commands/projects/list.js";
import { runProjectsShow } from "./commands/projects/show.js";
import { runProjectsUse } from "./commands/projects/use.js";
import { runBuildPromote } from "./commands/build/promote.js";
import { runBuildDownload } from "./commands/build/download.js";
import { runBuildList } from "./commands/build/list.js";
import { runBuildUpload } from "./commands/build/upload.js";
import { runBuildValidate } from "./commands/build/validate.js";
import {
  DeployFailureReported,
  parseDeployMode,
  runDeploy,
} from "./commands/deploy.js";
import { runUndeploy } from "./commands/undeploy.js";
import { runDeploymentsList } from "./commands/deployments/list.js";
import { runDeploymentsShow } from "./commands/deployments/show.js";
import { runDeploymentsMetrics } from "./commands/deployments/metrics.js";
import {
  runCanaryAbort,
  runCanaryAutoAbort,
  runCanaryPromote,
  runCanarySet,
  runCanaryStatus,
} from "./commands/canary/commands.js";
import { runInit } from "./commands/init.js";
import { formatInitTemplateHelp } from "./lib/project-templates.js";
import {
  runSourceDiff,
  runSourceDownload,
  runSourceHistory,
  runSourcePull,
  runSourcePush,
  runSourceRestore,
} from "./commands/source.js";
import { runFlowExport, runFlowImport } from "./commands/flow.js";
import { runSessionsBilling } from "./commands/sessions/billing.js";
import { runSessionsList } from "./commands/sessions/list.js";
import { runSessionsRecording } from "./commands/sessions/recording.js";
import { runSessionsRecordingDelete } from "./commands/sessions/recording/delete.js";
import { configureLogging } from "./lib/command-log.js";
import { formatCliError } from "./lib/api.js";
import { DEFAULT_API_BASE } from "./lib/config.js";

const require = createRequire(import.meta.url);
const { version: CLI_VERSION } = require("../package.json") as {
  version: string;
};

function collect(value: string, previous: string[]): string[] {
  return [...previous, value];
}

async function main(): Promise<void> {
  configureLogging();

  const program = new Command();

  program
    .name("voicethere")
    .description("VoiceThere cloud CLI")
    .version(CLI_VERSION)
    .option("-v, --verbose", "Detailed logs on stderr (API calls, timings)")
    .hook("preAction", (_thisCommand, actionCommand) => {
      configureLogging({ verbose: actionCommand.optsWithGlobals().verbose });
    });

  program
    .command("login")
    .description(
      "Sign in via browser device login (default) or store API keys manually",
    )
    .option(
      "--api-key <key>",
      "Org/project API key (vth_/vthc_) for manual login / automation",
    )
    .option("--api-base <url>", "API base URL", DEFAULT_API_BASE)
    .option(
      "--user-api-key <key>",
      "Personal user API key (vthu_) for manual login",
    )
    .option(
      "--dashboard-cookie <cookie>",
      "Legacy browser Cookie header (prefer browser login or --user-api-key)",
    )
    .option("--force", "Skip credential validation and start browser login")
    .option("--no-open", "Do not open the verification URL in a browser")
    .action(
      async (options: {
        apiKey?: string;
        apiBase?: string;
        userApiKey?: string;
        dashboardCookie?: string;
        force?: boolean;
        open?: boolean;
      }) => {
        await runLogin({
          apiKey: options.apiKey,
          apiBase: options.apiBase,
          userApiKey: options.userApiKey,
          dashboardCookie: options.dashboardCookie,
          force: Boolean(options.force),
          noOpen: options.open === false,
          cliVersion: CLI_VERSION,
        });
      },
    );

  const orgs = program
    .command("orgs")
    .description(
      "List and switch organizations (requires user API key or legacy dashboard cookie)",
    );

  orgs
    .command("list")
    .description("List organizations for the signed-in dashboard user")
    .action(async () => {
      await runOrgsList();
    });

  orgs
    .command("use")
    .description("Set the active organization")
    .argument("<orgId>", "Organization UUID")
    .action(async (orgId: string) => {
      await runOrgsUse(orgId);
    });

  const org = program
    .command("org")
    .description("Organization actions (user API key)");

  const orgTransferOwnership = org
    .command("transfer-ownership")
    .description(
      "Transfer organization ownership to another member (confirmation code if the server asks for one)",
    )
    .argument("[newOwnerUserId]", "User UUID of the new owner")
    .option(
      "--code <code>",
      "6-digit code from `org transfer-ownership request-code`",
    )
    .action(
      async (
        newOwnerUserId: string | undefined,
        options: { code?: string },
      ) => {
        if (!newOwnerUserId) {
          orgTransferOwnership.error(
            "error: missing required argument 'newOwnerUserId'",
          );
          return;
        }
        await runOrgTransferOwnership(newOwnerUserId, options);
      },
    );

  orgTransferOwnership
    .command("request-code")
    .description("Email a 6-digit ownership transfer code")
    .action(async () => {
      await runOrgTransferOwnershipRequestCode();
    });

  const account = program
    .command("account")
    .description("Account settings (user API key)");

  const accountDeletion = account
    .command("deletion")
    .description(
      "Preview or start account deletion (email verification required)",
    );

  accountDeletion
    .command("preview")
    .description("Show owned orgs and any in-flight deletion job")
    .action(async () => {
      await runAccountDeletionPreview();
    });

  accountDeletion
    .command("request-code")
    .description("Email a 6-digit verification code")
    .action(async () => {
      await runAccountDeletionRequestCode();
    });

  accountDeletion
    .command("confirm")
    .description("Confirm deletion with the emailed code")
    .argument("<code>", "6-digit verification code")
    .option("--wait", "Poll until account deletion completes or fails")
    .action(async (code: string, options: { wait?: boolean }) => {
      await runAccountDeletionConfirm(code, { wait: options.wait });
    });

  const projects = program
    .command("projects")
    .description("Manage agent projects");

  projects
    .command("list")
    .description("List projects in your organization")
    .action(async () => {
      await runProjectsList();
    });

  projects
    .command("create")
    .description("Create a new project")
    .argument("<name>", "Project display name")
    .option("--slug <slug>", "URL-safe slug (derived from name when omitted)")
    .option(
      "--no-link",
      "Do not write .voicethere/config.json in the current repo",
    )
    .option(
      "--bundle <path>",
      "Default bundle path stored in .voicethere/config.json",
      "dist/agent.js",
    )
    .action(
      async (
        name: string,
        options: {
          slug?: string;
          link?: boolean;
          bundle?: string;
        },
      ) => {
        await runProjectsCreate({
          name,
          slug: options.slug,
          link: options.link !== false,
          bundle: options.bundle,
        });
      },
    );

  projects
    .command("use")
    .description("Use a project for this repo (.voicethere/config.json)")
    .argument(
      "[projectId]",
      "Project UUID (interactive picker when omitted in a TTY)",
    )
    .option("--slug <slug>", "Override project slug in local config")
    .option("--name <name>", "Override display name in local config")
    .option("--bundle <path>", "Default bundle path", "dist/agent.js")
    .action(
      async (
        projectId: string | undefined,
        options: {
          slug?: string;
          name?: string;
          bundle?: string;
        },
      ) => {
        await runProjectsUse({
          projectId,
          slug: options.slug,
          name: options.name,
          bundle: options.bundle,
        });
      },
    );

  projects
    .command("show")
    .description("Show the active project (.voicethere/config.json)")
    .action(async () => {
      await runProjectsShow();
    });

  projects
    .command("delete")
    .description("Delete a project and all its builds")
    .argument(
      "[projectId]",
      "Project UUID (default: active project from .voicethere/config.json)",
    )
    .option("--force", "Skip interactive name confirmation")
    .option("--wait", "Poll until async project deletion completes or fails")
    .action(
      async (
        projectId: string | undefined,
        options: { force?: boolean; wait?: boolean },
      ) => {
        await runProjectsDelete({
          projectId,
          force: options.force,
          wait: options.wait,
        });
      },
    );

  const environment = projects
    .command("environment")
    .description("Manage non-secret AGENT_* variables for the active project");

  environment
    .command("list")
    .description("List environment variables")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(async (options: { project?: string }) => {
      await runProjectsEnvironmentList({ projectId: options.project });
    });

  environment
    .command("view")
    .description("View one environment variable")
    .argument("<key>", "Variable name (e.g. AGENT_GREETING)")
    .option("--project <id>", "Project UUID")
    .action(async (key: string, options: { project?: string }) => {
      await runProjectsEnvironmentView({ key, projectId: options.project });
    });

  environment
    .command("create")
    .description("Create an environment variable")
    .argument("<key>", "Variable name")
    .argument("<value>", "Variable value")
    .option("--project <id>", "Project UUID")
    .action(
      async (key: string, value: string, options: { project?: string }) => {
        await runProjectsEnvironmentUpsert({
          key,
          value,
          projectId: options.project,
        });
      },
    );

  environment
    .command("update")
    .description("Create or update an environment variable")
    .argument("<key>", "Variable name")
    .argument("<value>", "Variable value")
    .option("--project <id>", "Project UUID")
    .action(
      async (key: string, value: string, options: { project?: string }) => {
        await runProjectsEnvironmentUpsert({
          key,
          value,
          projectId: options.project,
        });
      },
    );

  environment
    .command("delete")
    .description("Delete an environment variable")
    .argument("<key>", "Variable name")
    .option("--project <id>", "Project UUID")
    .action(async (key: string, options: { project?: string }) => {
      await runProjectsEnvironmentDelete({ key, projectId: options.project });
    });

  const secrets = projects
    .command("secrets")
    .description("Manage encrypted AGENT_* secrets for the active project");

  secrets
    .command("list")
    .description("List secrets (masked values only)")
    .option("--project <id>", "Project UUID")
    .action(async (options: { project?: string }) => {
      await runProjectsSecretsList({ projectId: options.project });
    });

  secrets
    .command("create")
    .description("Create a secret (delete + recreate to change value)")
    .argument("<name>", "Secret name (e.g. AGENT_API_KEY)")
    .argument("[value]", "Secret value (or use --value-stdin)")
    .option("--value-stdin", "Read the secret value from stdin")
    .option("--project <id>", "Project UUID")
    .action(
      async (
        name: string,
        value: string | undefined,
        options: { project?: string; valueStdin?: boolean },
      ) => {
        await runProjectsSecretsCreate({
          name,
          value,
          valueStdin: options.valueStdin,
          projectId: options.project,
        });
      },
    );

  secrets
    .command("delete")
    .description("Delete a secret")
    .argument("<name>", "Secret name")
    .option("--project <id>", "Project UUID")
    .action(async (name: string, options: { project?: string }) => {
      await runProjectsSecretsDelete({ name, projectId: options.project });
    });

  const services = projects
    .command("services")
    .description(
      "Manage project services: your own container images (for example an MCP server) that run next to the agent",
    );

  services
    .command("list")
    .description("List services of the project")
    .option("--project <id>", "Project UUID")
    .option("--json", "Output JSON")
    .action(async (options: { project?: string; json?: boolean }) => {
      await runProjectsServicesList({
        projectId: options.project,
        json: options.json,
      });
    });

  services
    .command("show")
    .description("Show one service as JSON")
    .argument("<name>", "Service name")
    .option("--project <id>", "Project UUID")
    .action(async (name: string, options: { project?: string }) => {
      await runProjectsServicesShow({ name, projectId: options.project });
    });

  services
    .command("set")
    .description(
      "Create or update a service. On update, flags you leave out keep their current value",
    )
    .argument("<name>", "Service name")
    .option("--project <id>", "Project UUID")
    .option("--image <ref>", "Image reference (required on create)")
    .option(
      "--registry-credential <name>",
      "Registry credential for a private image",
    )
    .option(
      "--port <name:port>",
      "Port, for example mcp:8080 (repeatable)",
      collect,
      [],
    )
    .option(
      "--health <check>",
      "Health check: http:<path>:<port> or tcp:<port> (required on create)",
    )
    .option("--env <KEY=VALUE>", "Plain env var (repeatable)", collect, [])
    .option(
      "--env-from-project <mode>",
      "Project env passed to the service: none, selected or all",
    )
    .option(
      "--env-key <K>",
      "Project env var to pass (repeatable)",
      collect,
      [],
    )
    .option(
      "--secret-key <S>",
      "Project secret to pass (repeatable)",
      collect,
      [],
    )
    .option("--cpu <millis>", "CPU in millicores")
    .option("--memory <MiB>", "Memory in MiB")
    .option("--run-mode <mode>", "on_demand or always_on")
    .option("--idle-stop <minutes>", "Minutes idle before an on-demand stop")
    .option("--start-timeout <seconds>", "Seconds to wait for the health check")
    .option("--enabled <bool>", "true or false")
    .option(
      "--command <part>",
      "Container command part (repeatable)",
      collect,
      [],
    )
    .option("--arg <value>", "Container argument (repeatable)", collect, [])
    .action(
      async (
        name: string,
        options: {
          project?: string;
          image?: string;
          registryCredential?: string;
          port: string[];
          health?: string;
          env: string[];
          envFromProject?: string;
          envKey: string[];
          secretKey: string[];
          cpu?: string;
          memory?: string;
          runMode?: string;
          idleStop?: string;
          startTimeout?: string;
          enabled?: string;
          command: string[];
          arg: string[];
        },
      ) => {
        await runProjectsServicesSet({
          name,
          projectId: options.project,
          image: options.image,
          registryCredential: options.registryCredential,
          port: options.port,
          health: options.health,
          env: options.env,
          envFromProject: options.envFromProject,
          envKey: options.envKey,
          secretKey: options.secretKey,
          cpu: options.cpu,
          memory: options.memory,
          runMode: options.runMode,
          idleStop: options.idleStop,
          startTimeout: options.startTimeout,
          enabled: options.enabled,
          command: options.command,
          arg: options.arg,
        });
      },
    );

  services
    .command("delete")
    .description("Delete a service")
    .argument("<name>", "Service name")
    .option("--project <id>", "Project UUID")
    .option("-y, --yes", "Skip the confirmation prompt")
    .action(
      async (name: string, options: { project?: string; yes?: boolean }) => {
        await runProjectsServicesDelete({
          name,
          projectId: options.project,
          yes: options.yes,
        });
      },
    );

  services
    .command("rotate-token")
    .description(
      "Rotate the service token; the previous one stays valid briefly",
    )
    .argument("<name>", "Service name")
    .option("--project <id>", "Project UUID")
    .action(async (name: string, options: { project?: string }) => {
      await runProjectsServicesRotateToken({
        name,
        projectId: options.project,
      });
    });

  const registryCredentials = projects
    .command("registry-credentials")
    .description("Manage container registry credentials for private images");

  registryCredentials
    .command("list")
    .description("List registry credentials (no passwords)")
    .option("--project <id>", "Project UUID")
    .option("--json", "Output JSON")
    .action(async (options: { project?: string; json?: boolean }) => {
      await runRegistryCredentialsList({
        projectId: options.project,
        json: options.json,
      });
    });

  registryCredentials
    .command("set")
    .description("Create or replace a registry credential")
    .argument("<name>", "Credential name")
    .requiredOption("--host <registry>", "Registry host, for example ghcr.io")
    .requiredOption("--username <user>", "Registry username")
    .option("--password-stdin", "Read the password from stdin (required)")
    .option("--project <id>", "Project UUID")
    .action(
      async (
        name: string,
        options: {
          host: string;
          username: string;
          passwordStdin?: boolean;
          project?: string;
        },
      ) => {
        await runRegistryCredentialsSet({
          name,
          host: options.host,
          username: options.username,
          passwordStdin: options.passwordStdin,
          projectId: options.project,
        });
      },
    );

  registryCredentials
    .command("delete")
    .description("Delete a registry credential")
    .argument("<name>", "Credential name")
    .option("--project <id>", "Project UUID")
    .action(async (name: string, options: { project?: string }) => {
      await runRegistryCredentialsDelete({
        name,
        projectId: options.project,
      });
    });

  const npmRegistries = projects
    .command("npm-registries")
    .description(
      "Map npm scopes to private package registries for code compiles",
    );

  npmRegistries
    .command("list")
    .description("List npm registry mappings (no tokens)")
    .option("--project <id>", "Project UUID")
    .option("--json", "Output JSON")
    .action(async (options: { project?: string; json?: boolean }) => {
      await runNpmRegistriesList({
        projectId: options.project,
        json: options.json,
      });
    });

  npmRegistries
    .command("set")
    .description("Create or replace the registry for an npm scope")
    .argument("<scope>", "npm scope, for example @acme")
    .requiredOption("--url <https url>", "Registry URL (https, default port)")
    .option(
      "--extra-host <host>",
      "Extra download host the registry needs (repeatable, at most 3)",
      (value: string, previous: string[] = []) => [...previous, value],
    )
    .option(
      "--token-secret <name>",
      "Name of an existing project secret that holds the registry token",
    )
    .option("--project <id>", "Project UUID")
    .option("--json", "Output JSON")
    .action(
      async (
        scope: string,
        options: {
          url: string;
          extraHost?: string[];
          tokenSecret?: string;
          project?: string;
          json?: boolean;
        },
      ) => {
        await runNpmRegistriesSet({
          scope,
          url: options.url,
          extraHost: options.extraHost,
          tokenSecret: options.tokenSecret,
          projectId: options.project,
          json: options.json,
        });
      },
    );

  npmRegistries
    .command("delete")
    .description("Delete the registry mapping for an npm scope")
    .argument("<scope>", "npm scope, for example @acme")
    .option("--project <id>", "Project UUID")
    .action(async (scope: string, options: { project?: string }) => {
      await runNpmRegistriesDelete({ scope, projectId: options.project });
    });

  const settings = projects
    .command("settings")
    .description("Runner pool settings (warm pool, idle scale-down)");

  settings
    .command("list")
    .description("List runner settings for the active project")
    .option("--project <id>", "Project UUID")
    .action(async (options: { project?: string }) => {
      await runProjectsSettingsList({ projectId: options.project });
    });

  settings
    .command("set")
    .description("Set a runner setting")
    .argument(
      "<name>",
      "Setting name (mode, warm_pool_enabled, idle_scale_down_seconds, ...)",
    )
    .argument("<value>", "Setting value")
    .option("--project <id>", "Project UUID")
    .action(
      async (name: string, value: string, options: { project?: string }) => {
        await runProjectsSettingsSet({
          name,
          value,
          projectId: options.project,
        });
      },
    );

  const subscription = projects
    .command("subscription")
    .description("List and assign project subscriptions");

  subscription
    .command("list")
    .description("List organization subscriptions")
    .action(async () => {
      await runProjectsSubscriptionList();
    });

  subscription
    .command("show")
    .description("Show assigned subscription for a project")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(async (options: { project?: string }) => {
      await runProjectsSubscriptionShow({ projectId: options.project });
    });

  subscription
    .command("set")
    .description("Assign or clear subscription for a project")
    .argument("<subscriptionId>", "Subscription UUID, or 'none' to clear")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(async (subscriptionId: string, options: { project?: string }) => {
      await runProjectsSubscriptionSet({
        projectId: options.project,
        subscriptionId,
      });
    });

  const usage = projects
    .command("usage")
    .description("Read project or organization usage credits");

  usage
    .command("show")
    .description(
      "Show usage credits (project default, or org rollup with --org)",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--org", "Organization rollup instead of a single project")
    .option("--period <period>", "24h, 7d, 30d, or utc_month")
    .option("--from <iso>", "Custom range start (ISO-8601)")
    .option("--to <iso>", "Custom range end (ISO-8601)")
    .option("--bucket <bucket>", "hour or day time-series bucket")
    .action(
      async (options: {
        project?: string;
        org?: boolean;
        period?: "24h" | "7d" | "30d" | "utc_month";
        from?: string;
        to?: string;
        bucket?: "hour" | "day";
      }) => {
        await runProjectsUsageShow({
          projectId: options.project,
          org: options.org,
          period: options.period,
          from: options.from,
          to: options.to,
          bucket: options.bucket,
        });
      },
    );

  program
    .command("usage")
    .description("Show usage credits for the current project or organization")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--org", "Organization rollup instead of a single project")
    .option("--period <period>", "24h, 7d, 30d, or utc_month")
    .option("--from <iso>", "Custom range start (ISO-8601)")
    .option("--to <iso>", "Custom range end (ISO-8601)")
    .option("--bucket <bucket>", "hour or day time-series bucket")
    .action(
      async (options: {
        project?: string;
        org?: boolean;
        period?: "24h" | "7d" | "30d" | "utc_month";
        from?: string;
        to?: string;
        bucket?: "hour" | "day";
      }) => {
        await runProjectsUsageShow({
          projectId: options.project,
          org: options.org,
          period: options.period,
          from: options.from,
          to: options.to,
          bucket: options.bucket,
        });
      },
    );

  const sessionSettings = projects
    .command("session-settings")
    .description(
      "WebRTC idle timeout and crash error message (apply on next deploy)",
    )
    .addHelpText("after", formatSessionSettingsGroupHelp());

  sessionSettings
    .command("list")
    .description(
      "List session settings for the active project (key=value lines)",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .addHelpText(
      "after",
      "\nOutput: one line per configured key, e.g. idle_timeout_seconds=30\n",
    )
    .action(async (options: { project?: string }) => {
      await runProjectsSessionSettingsList({ projectId: options.project });
    });

  sessionSettings
    .command("set")
    .description("Set one session setting; prints updated settings as JSON")
    .argument("<name>", `Setting name: ${sessionSettingNamesHelp()}`)
    .argument(
      "<value>",
      "Boolean, number, or string (see session-settings --help)",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(
      async (name: string, value: string, options: { project?: string }) => {
        await runProjectsSessionSettingsSet({
          name,
          value,
          projectId: options.project,
        });
      },
    );

  const billingSettings = projects
    .command("billing-settings")
    .description(
      "Project billing toggles and spend caps (metered overage, storage overage, budget cap)",
    )
    .addHelpText("after", formatBillingSettingsGroupHelp());

  billingSettings
    .command("list")
    .description(
      "List billing settings for the active project (key=value lines)",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .addHelpText(
      "after",
      "\nOutput: settable keys plus effective/org context fields.\n",
    )
    .action(async (options: { project?: string }) => {
      await runProjectsBillingSettingsList({ projectId: options.project });
    });

  billingSettings
    .command("set")
    .description("Set one billing setting; prints updated settings as JSON")
    .argument("<name>", `Setting name: ${billingSettingNamesHelp()}`)
    .argument(
      "<value>",
      "Boolean, amount, currency, or null|none to clear (see billing-settings --help)",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(
      async (name: string, value: string, options: { project?: string }) => {
        await runProjectsBillingSettingsSet({
          name,
          value,
          projectId: options.project,
        });
      },
    );

  const logs = projects
    .command("logs")
    .description("List structured agent logs for the active project");

  logs
    .command("list")
    .description(
      "List recent agent logs (default: last 20 for project). Use --severity or --level to filter; --session scopes to one conversation.",
    )
    .option("--project <id>", "Project UUID")
    .option("--limit <n>", "Max rows when listing project logs", "20")
    .option(
      "--session <id>",
      "Filter to one orchestrator session id (one conversation)",
    )
    .option("--q <text>", "Search log messages")
    .option("--level <level>", "Filter by level (debug|info|warn|error)")
    .option(
      "--severity <level>",
      "Filter by severity (debug|info|warn|error); alias for --level",
    )
    .option("--from <ISO>", "Only logs created at or after this ISO 8601 time")
    .option("--to <ISO>", "Only logs created at or before this ISO 8601 time")
    .option("--json", "Output JSON")
    .action(
      async (options: {
        project?: string;
        limit?: string;
        session?: string;
        q?: string;
        level?: string;
        severity?: string;
        from?: string;
        to?: string;
        json?: boolean;
      }) => {
        await runProjectsLogsList({
          projectId: options.project,
          limit: options.limit ? Number.parseInt(options.limit, 10) : undefined,
          sessionId: options.session,
          q: options.q,
          level: options.level as
            "debug" | "info" | "warn" | "error" | undefined,
          severity: options.severity as
            "debug" | "info" | "warn" | "error" | undefined,
          from: options.from,
          to: options.to,
          json: options.json,
        });
      },
    );

  const metrics = projects
    .command("metrics")
    .description("Project metrics: overview, sessions, agent, voice");

  const metricsRangeOptions = (
    cmd: ReturnType<typeof metrics.command>,
    periods: string,
  ) =>
    cmd
      .option("--project <id>", "Project UUID")
      .option("--period <period>", `Preset window (${periods}; default 24h)`)
      .option("--start <ISO>", "Custom window start (ISO 8601; needs --end)")
      .option("--end <ISO>", "Custom window end (ISO 8601; needs --start)")
      .option("--json", "Print the raw API response as JSON");

  type MetricsCliOptions = {
    project?: string;
    period?: string;
    start?: string;
    end?: string;
    json?: boolean;
  };

  metricsRangeOptions(
    metrics
      .command("overview")
      .description("Session totals, error rate and billable seconds"),
    "1h|6h|24h|7d|30d|mtd",
  ).action(async (options: MetricsCliOptions) => {
    await runProjectsMetricsOverview({
      ...options,
      projectId: options.project,
    });
  });

  metricsRangeOptions(
    metrics
      .command("sessions")
      .description("Session totals, durations and failures by reason"),
    "1h|6h|24h|7d|30d|mtd",
  ).action(async (options: MetricsCliOptions) => {
    await runProjectsMetricsSessions({
      ...options,
      projectId: options.project,
    });
  });

  metricsRangeOptions(
    metrics
      .command("agent")
      .description("Agent log counts, crashes and top errors"),
    "1h|6h|24h|7d|30d|mtd",
  ).action(async (options: MetricsCliOptions) => {
    await runProjectsMetricsAgent({ ...options, projectId: options.project });
  });

  metricsRangeOptions(
    metrics
      .command("voice")
      .description("Speech latency percentiles (kept for 14 days)"),
    "1h|6h|24h|7d",
  ).action(async (options: MetricsCliOptions) => {
    await runProjectsMetricsVoice({ ...options, projectId: options.project });
  });

  const conversation = projects
    .command("conversation")
    .description("Search and inspect stored voice conversation transcripts");

  conversation
    .command("list")
    .description("List recent project conversations (default limit 50)")
    .option("--project <id>", "Project UUID")
    .option("--limit <n>", "Max sessions to return", "50")
    .option("--q <text>", "Search transcript text or session id")
    .option("--period <period>", "24h, 7d, 30d, or utc_month")
    .option("--from <iso>", "Custom range start (ISO-8601)")
    .option("--to <iso>", "Custom range end (ISO-8601)")
    .option("--cursor <token>", "Pagination cursor from a previous list")
    .option("--json", "Output JSON")
    .action(
      async (options: {
        project?: string;
        limit?: string;
        q?: string;
        period?: "24h" | "7d" | "30d" | "utc_month";
        from?: string;
        to?: string;
        cursor?: string;
        json?: boolean;
      }) => {
        await runProjectsConversationList({
          projectId: options.project,
          limit: options.limit ? Number.parseInt(options.limit, 10) : undefined,
          q: options.q,
          period: options.period,
          from: options.from,
          to: options.to,
          cursor: options.cursor,
          json: options.json,
        });
      },
    );

  conversation
    .command("get")
    .description("Load the full turn timeline for one session")
    .argument("<sessionId>", "Orchestrator session id")
    .option("--project <id>", "Project UUID")
    .option("--tool-calls", "Include tool calls as tool turns")
    .option("--json", "Output JSON")
    .action(
      async (
        sessionId: string,
        options: { project?: string; toolCalls?: boolean; json?: boolean },
      ) => {
        await runProjectsConversationGet({
          projectId: options.project,
          sessionId,
          toolCalls: options.toolCalls,
          json: options.json,
        });
      },
    );

  conversation
    .command("search")
    .description("Search conversation history (alias for list --q)")
    .argument("<query>", "Search transcript text or session id")
    .option("--project <id>", "Project UUID")
    .option("--limit <n>", "Max sessions to return", "50")
    .option("--period <period>", "24h, 7d, 30d, or utc_month")
    .option("--from <iso>", "Custom range start (ISO-8601)")
    .option("--to <iso>", "Custom range end (ISO-8601)")
    .option("--json", "Output JSON")
    .action(
      async (
        query: string,
        options: {
          project?: string;
          limit?: string;
          period?: "24h" | "7d" | "30d" | "utc_month";
          from?: string;
          to?: string;
          json?: boolean;
        },
      ) => {
        await runProjectsConversationSearch({
          projectId: options.project,
          query,
          limit: options.limit ? Number.parseInt(options.limit, 10) : undefined,
          period: options.period,
          from: options.from,
          to: options.to,
          json: options.json,
        });
      },
    );

  conversation
    .command("delete")
    .description(
      "Delete a WhatsApp or Telegram conversation with its messages and stored media",
    )
    .argument("<id>", "Messaging conversation id")
    .requiredOption("--channel <channel>", "whatsapp or telegram")
    .option("--project <id>", "Project UUID")
    .option("--yes", "Skip the confirmation prompt")
    .option("--json", "Output JSON")
    .action(
      async (
        id: string,
        options: {
          channel: string;
          project?: string;
          yes?: boolean;
          json?: boolean;
        },
      ) => {
        await runProjectsConversationDelete({
          projectId: options.project,
          conversationId: id,
          channel: options.channel,
          yes: options.yes,
          json: options.json,
        });
      },
    );

  const voiceUploads = projects
    .command("voice-uploads")
    .description("List and delete Telegram voice uploads");

  voiceUploads
    .command("list")
    .description("List Telegram voice uploads and the conversations using them")
    .option("--conversation <id>", "Only uploads sent in this conversation")
    .option("--connection <id>", "Only uploads of this Telegram connection")
    .option("--project <id>", "Project UUID")
    .option("--json", "Output JSON")
    .action(
      async (options: {
        conversation?: string;
        connection?: string;
        project?: string;
        json?: boolean;
      }) => {
        await runVoiceUploadsList({
          projectId: options.project,
          conversation: options.conversation,
          connection: options.connection,
          json: options.json,
        });
      },
    );

  voiceUploads
    .command("delete")
    .description(
      "Delete voice uploads of one conversation, one contact, one object, or the unreferenced ones",
    )
    .argument(
      "[objectName]",
      "One upload, named <connection id>:<file> as list shows it",
    )
    .option("--conversation <id>", "Delete the uploads this conversation sent")
    .option(
      "--contact <id>",
      "Delete the uploads of this contact's conversations",
    )
    .option(
      "--unreferenced",
      "Delete uploads no message references (needs --connection)",
    )
    .option("--connection <id>", "Telegram connection for --unreferenced")
    .option(
      "--force",
      "With <objectName>: also delete if messages still reference it",
    )
    .option("--project <id>", "Project UUID")
    .option("--yes", "Skip the confirmation prompt")
    .option("--json", "Output JSON")
    .action(
      async (
        objectName: string | undefined,
        options: {
          conversation?: string;
          contact?: string;
          unreferenced?: boolean;
          connection?: string;
          force?: boolean;
          project?: string;
          yes?: boolean;
          json?: boolean;
        },
      ) => {
        await runVoiceUploadsDelete({
          projectId: options.project,
          objectName,
          conversation: options.conversation,
          contact: options.contact,
          unreferenced: options.unreferenced,
          connection: options.connection,
          force: options.force,
          yes: options.yes,
          json: options.json,
        });
      },
    );

  conversation
    .command("export")
    .description("Export conversation transcripts to a downloadable JSON file")
    .option("--project <id>", "Project UUID")
    .option("--session <id>", "Export one session by orchestrator session id")
    .option(
      "--q <text>",
      "Export sessions matching transcript text or session id",
    )
    .option(
      "--all",
      "Export all conversations (optionally within a time window)",
    )
    .option(
      "--period <period>",
      "24h, 7d, 30d, or utc_month (filter/all modes)",
    )
    .option("--from <iso>", "Custom range start (ISO-8601)")
    .option("--to <iso>", "Custom range end (ISO-8601)")
    .option("--wait", "Poll until the export job completes or fails")
    .option("-o, --output <path>", "Write downloaded export JSON to this path")
    .option("--json", "Output final job status as JSON (with --wait)")
    .action(
      async (options: {
        project?: string;
        session?: string;
        q?: string;
        all?: boolean;
        period?: "24h" | "7d" | "30d" | "utc_month";
        from?: string;
        to?: string;
        wait?: boolean;
        output?: string;
        json?: boolean;
      }) => {
        await runProjectsConversationExport({
          projectId: options.project,
          session: options.session,
          q: options.q,
          all: options.all,
          period: options.period,
          from: options.from,
          to: options.to,
          wait: options.wait,
          output: options.output,
          json: options.json,
        });
      },
    );

  const widget = projects
    .command("widget")
    .description("Configure and publish the embeddable voice/chat widget");

  widget
    .command("show")
    .description("Show widget draft, publish status, and CDN URLs")
    .option("--project <id>", "Project UUID")
    .option("--cdn-base <url>", "Override widget CDN origin")
    .option("--json", "Output JSON")
    .action(
      async (options: {
        project?: string;
        cdnBase?: string;
        json?: boolean;
      }) => {
        await runProjectsWidgetShow({
          projectId: options.project,
          cdnBase: options.cdnBase,
          json: options.json,
        });
      },
    );

  widget
    .command("set")
    .description("Merge flags into the widget draft and save")
    .option("--project <id>", "Project UUID")
    .option(
      "--preset <id>",
      "pill-dark, pill-light, rounded-card, minimal-bar, or voice-orb",
    )
    .option(
      "--position <corner>",
      "bottom-right, bottom-left, top-right, top-left, bottom-center, top-center, center-right, center-left, or custom",
    )
    .option("--mode <mode>", "chat or voice")
    .option("--launcher-label <text>", "Launcher button label")
    .option("--greeting <text>", "Initial greeting text")
    .option("--theme-primary <hex>", "Theme primary color (#RGB or #RRGGBB)")
    .option("--theme-background <hex>", "Theme background color")
    .option("--theme-text <hex>", "Theme text color")
    .option("--json", "Output JSON")
    .action(
      async (options: {
        project?: string;
        preset?: string;
        position?: string;
        mode?: string;
        launcherLabel?: string;
        greeting?: string;
        themePrimary?: string;
        themeBackground?: string;
        themeText?: string;
        json?: boolean;
      }) => {
        await runProjectsWidgetSet({
          projectId: options.project,
          preset: options.preset,
          position: options.position,
          mode: options.mode,
          launcherLabel: options.launcherLabel,
          greeting: options.greeting,
          themePrimary: options.themePrimary,
          themeBackground: options.themeBackground,
          themeText: options.themeText,
          json: options.json,
        });
      },
    );

  widget
    .command("deploy")
    .description("Publish the widget draft to the CDN")
    .option("--project <id>", "Project UUID")
    .option("--wait", "Poll until publish completes or fails")
    .option("--timeout-ms <ms>", "Max wait time when using --wait", "90000")
    .option("--cdn-base <url>", "Override widget CDN origin for printed URLs")
    .option("--json", "Output JSON")
    .action(
      async (options: {
        project?: string;
        wait?: boolean;
        timeoutMs?: string;
        cdnBase?: string;
        json?: boolean;
      }) => {
        await runProjectsWidgetDeploy({
          projectId: options.project,
          wait: options.wait,
          timeoutMs: options.timeoutMs
            ? Number.parseInt(options.timeoutMs, 10)
            : undefined,
          cdnBase: options.cdnBase,
          json: options.json,
        });
      },
    );

  const voice = projects
    .command("voice")
    .description("STT/TTS vendor and model settings for voice sessions");

  voice
    .command("catalog")
    .description(
      "List VoiceThere speech-to-text/text-to-speech models from the control plane (no hardcoded ids)",
    )
    .option("--json", "Print full /voice/models JSON (providers + models)")
    .action(async (options: { json?: boolean }) => {
      await runProjectsVoiceCatalog({ json: Boolean(options.json) });
    });

  voice
    .command("show")
    .description("Show voice settings for the active project")
    .option("--project <id>", "Project UUID")
    .action(async (options: { project?: string }) => {
      await runProjectsVoiceShow({ projectId: options.project });
    });

  voice
    .command("set")
    .description(
      "Update voice settings (requires redeploy). Use --interactive to pick models from the VoiceThere model catalog",
    )
    .option("--project <id>", "Project UUID")
    .option(
      "--stt-provider <id>",
      "STT provider id (voicethere for the built-in vendor; local-sherpa is still accepted)",
    )
    .option(
      "--tts-provider <id>",
      "TTS provider id (voicethere for the built-in vendor; local-sherpa is still accepted)",
    )
    .option(
      "--stt-model-id <id>",
      "VoiceThere STT catalog id (when the STT vendor is VoiceThere, id voicethere); list via voice catalog",
    )
    .option(
      "--tts-model-id <id>",
      "VoiceThere TTS catalog id (when the TTS vendor is VoiceThere, id voicethere); list via voice catalog",
    )
    .option("--stt-model <name>", "Cloud STT model name")
    .option("--stt-language <code>", "Cloud STT language code")
    .option("--tts-model <name>", "Cloud TTS model name")
    .option("--tts-voice <id>", "Cloud TTS voice id")
    .option(
      "--interactive",
      "Fetch VoiceThere catalog and prompt to select STT/TTS models",
    )
    .action(
      async (options: ProjectsVoiceSetOptions & { interactive?: boolean }) => {
        await runProjectsVoiceSet({
          ...options,
          interactive: Boolean(options.interactive),
        });
      },
    );

  const voiceAdvanced = projects
    .command("voice-advanced")
    .description(
      "Advanced voice pipeline settings (VAD, barge-in, STT lifecycle)",
    );

  voiceAdvanced
    .command("list")
    .description("List resolved advanced voice settings for the active project")
    .option("--project <id>", "Project UUID")
    .action(async (options: { project?: string }) => {
      await runProjectsVoiceAdvancedList({ projectId: options.project });
    });

  voiceAdvanced
    .command("set")
    .description("Set one advanced voice setting (requires redeploy to apply)")
    .argument("<name>", `Setting key (${voiceAdvancedSettingNamesHelp()})`)
    .argument("<value>", "New value")
    .option("--project <id>", "Project UUID")
    .action(
      async (name: string, value: string, options: { project?: string }) => {
        await runProjectsVoiceAdvancedSet({
          name,
          value,
          projectId: options.project,
        });
      },
    );

  voiceAdvanced
    .command("reset")
    .description("Clear all advanced voice overrides (library defaults)")
    .option("--project <id>", "Project UUID")
    .action(async (options: { project?: string }) => {
      await runProjectsVoiceAdvancedReset({ projectId: options.project });
    });

  voiceAdvanced.addHelpText("after", formatVoiceAdvancedSettingsGroupHelp);

  const build = program.command("build").description("Agent bundle operations");

  build
    .command("validate")
    .description("Run @voicethere/agent sandbox verify on a bundle")
    .argument("[file]", "Bundle path (default: config bundle or dist/agent.js)")
    .action(async (file?: string) => {
      await runBuildValidate({ file });
    });

  build
    .command("list")
    .description("List uploaded builds for the active project (newest first)")
    .action(async () => {
      await runBuildList();
    });

  build
    .command("upload")
    .description("Validate (unless skipped) and upload a bundle")
    .argument("[file]", "Bundle path (default: config bundle or dist/agent.js)")
    .option("-m, --message <text>", "Build label (like a git commit message)")
    .option("--skip-validate", "Upload without local sandbox verify")
    .option(
      "--print-id",
      "Print only the new build UUID on stdout (for scripts / CI)",
    )
    .action(
      async (
        file: string | undefined,
        options: {
          message?: string;
          skipValidate?: boolean;
          printId?: boolean;
        },
      ) => {
        await runBuildUpload({
          file,
          message: options.message,
          skipValidate: options.skipValidate,
          printId: options.printId,
        });
      },
    );

  build
    .command("promote")
    .description(
      "Set active build in the control plane (use deploy --wait to roll out to runners)",
    )
    .argument(
      "[buildId]",
      "Build UUID (interactive picker when omitted in a TTY)",
    )
    .action(async (buildId?: string) => {
      await runBuildPromote({ buildId });
    });

  build
    .command("download")
    .description("Download a compiled agent bundle as JavaScript")
    .requiredOption("-o, --output <path>", "Write bundle to this path")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option(
      "--build-id <id>",
      "Build UUID (default: active or newest passed build)",
    )
    .action(
      async (options: {
        output: string;
        project?: string;
        buildId?: string;
      }) => {
        await runBuildDownload({
          output: options.output,
          projectId: options.project,
          buildId: options.buildId,
        });
      },
    );

  const apiKeys = program
    .command("api-keys")
    .description("Manage organization API keys");

  apiKeys
    .command("list")
    .description("List API keys (prefix and permissions only)")
    .action(async () => {
      await runApiKeysList();
    });

  apiKeys
    .command("create")
    .description("Create an API key (plaintext shown once)")
    .requiredOption("--name <name>", "Display name for the key")
    .option("--kind <kind>", "admin or client", "admin")
    .option(
      "--project-id <id>",
      "Project UUID for a client key (overrides the linked project)",
    )
    .option("--expires-in-days <days>", "Lifetime in days (max 180)", (value) =>
      Number.parseInt(value, 10),
    )
    .action(
      async (options: {
        name: string;
        kind?: string;
        projectId?: string;
        expiresInDays?: number;
      }) => {
        const kind = options.kind === "client" ? "client" : "admin";
        await runApiKeysCreate({
          name: options.name,
          kind,
          projectId: options.projectId,
          expiresInDays: options.expiresInDays,
        });
      },
    );

  apiKeys
    .command("revoke")
    .description("Revoke an API key by id")
    .argument("<id>", "API key UUID")
    .action(async (id: string) => {
      await runApiKeysRevoke({ id });
    });

  const sessions = program
    .command("sessions")
    .description("Explore voice sessions and billing");

  sessions
    .command("list")
    .description("List sessions for a project (newest first)")
    .argument("[projectId]", "Project UUID (default: .voicethere/config.json)")
    .option("--project <id>", "Project UUID (alias for positional projectId)")
    .option(
      "--start <n>",
      "Start index for pagination (default 0)",
      (value) => Number.parseInt(value, 10),
      0,
    )
    .option(
      "--end <n>",
      "Exclusive end index (default: start + 50 when omitted)",
      (value) => Number.parseInt(value, 10),
    )
    .option("--failed", "Only failed sessions")
    .option(
      "--reason <key>",
      "Only sessions that failed with this reason key (implies --failed)",
    )
    .option(
      "--from <ISO>",
      "Only sessions created at or after this ISO 8601 time",
    )
    .option(
      "--to <ISO>",
      "Only sessions created at or before this ISO 8601 time",
    )
    .option("--json", "Print the raw page JSON")
    .action(
      async (
        projectIdArg: string | undefined,
        options: {
          project?: string;
          start: number;
          end?: number;
          failed?: boolean;
          reason?: string;
          from?: string;
          to?: string;
          json?: boolean;
        },
      ) => {
        await runSessionsList({
          projectId: options.project ?? projectIdArg,
          start: options.start,
          end: options.end,
          failed: options.failed,
          reason: options.reason,
          from: options.from,
          to: options.to,
          json: options.json,
        });
      },
    );

  sessions
    .command("billing")
    .description("Show billing for one session (orchestrator session id)")
    .argument(
      "<sessionId>",
      "Orchestrator session id from list or startSession",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--json", "Print JSON")
    .action(
      async (
        sessionId: string,
        options: { project?: string; json?: boolean },
      ) => {
        await runSessionsBilling({
          sessionId,
          projectId: options.project,
          json: options.json,
        });
      },
    );

  const recording = sessions
    .command("recording")
    .description("Show, download, or delete session audio recordings");

  recording
    .command("get", { isDefault: true })
    .description("Show or download session audio recording metadata (default)")
    .argument(
      "<sessionId>",
      "Orchestrator session id from list or startSession",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--wait", "Poll until recording is ready or failed")
    .option(
      "--timeout-ms <n>",
      "Max wait time in ms (default 120000; env VOICETHERE_SESSION_RECORDING_TIMEOUT_MS)",
      (value) => Number.parseInt(value, 10),
    )
    .option(
      "-o, --output <path>",
      "Write recording audio to this path (requires --wait)",
    )
    .option(
      "--format <opus|wav|mp3>",
      "Output audio format when writing --output (default: infer from extension, else wav)",
    )
    .option("--json", "Output recording metadata as JSON")
    .action(
      async (
        sessionId: string,
        options: {
          project?: string;
          wait?: boolean;
          timeoutMs?: number;
          output?: string;
          format?: string;
          json?: boolean;
        },
      ) => {
        await runSessionsRecording({
          sessionId,
          projectId: options.project,
          wait: options.wait,
          timeoutMs: options.timeoutMs,
          output: options.output,
          format: options.format,
          json: options.json,
        });
      },
    );

  recording
    .command("delete")
    .description("Delete a session recording")
    .argument(
      "<sessionId>",
      "Orchestrator session id from list or startSession",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(async (sessionId: string, options: { project?: string }) => {
      await runSessionsRecordingDelete({
        sessionId,
        projectId: options.project,
      });
    });

  program
    .command("init")
    .description(
      "Scaffold a local npm agent workspace and optionally create a linked cloud project",
    )
    .argument("[dir]", "Target directory (default: current directory)", ".")
    .option(
      "--name <name>",
      "Cloud and package display name (default: directory name)",
    )
    .option(
      "--slug <slug>",
      "URL-safe project slug (derived from name when omitted)",
    )
    .option(
      "--template <id>",
      "Product template from @voicethere/agent, or blank (default: echo)",
      "echo",
    )
    .option(
      "--local-only",
      "Write files locally only — no login, cloud project, or source upload",
    )
    .option("--no-install", "Skip npm install in the target directory")
    .option("--force", "Overwrite when package.json already exists")
    .addHelpText("after", () => formatInitTemplateHelp())
    .action(
      async (
        dir: string,
        options: {
          name?: string;
          slug?: string;
          template?: string;
          localOnly?: boolean;
          install?: boolean;
          force?: boolean;
        },
      ) => {
        await runInit({
          dir,
          name: options.name,
          slug: options.slug,
          template: options.template,
          localOnly: options.localOnly,
          noInstall: options.install === false,
          force: options.force,
        });
      },
    );

  const source = program
    .command("source")
    .description("Sync agent source with the dashboard Code workspace");

  source
    .command("push")
    .description("Upload local workspace sources to the cloud project")
    .option(
      "--message <text>",
      "Note stored with the saved version (max 200 characters)",
    )
    .action(async (options: { message?: string }) => {
      await runSourcePush({ message: options.message });
    });

  source
    .command("history")
    .description("List saved versions of the Code workspace")
    .option("--limit <n>", "Number of versions to show (1-100)", "20")
    .option("--json", "Print the versions as JSON")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(
      async (options: { limit: string; json?: boolean; project?: string }) => {
        await runSourceHistory({
          limit: Number(options.limit),
          json: options.json,
          projectId: options.project,
        });
      },
    );

  source
    .command("diff")
    .description("Show what changed between two saved versions")
    .argument("<from>", "Older revision")
    .argument("[to]", "Newer revision (default: current)")
    .option("--name-only", "Print status and path only")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(
      async (
        from: string,
        to: string | undefined,
        options: { nameOnly?: boolean; project?: string },
      ) => {
        await runSourceDiff(from, to, {
          nameOnly: options.nameOnly,
          projectId: options.project,
        });
      },
    );

  source
    .command("restore")
    .description("Restore the Code workspace to a saved version")
    .argument("<revision>", "Revision to restore")
    .option("--yes", "Skip the confirmation prompt")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(
      async (
        revision: string,
        options: { yes?: boolean; project?: string },
      ) => {
        await runSourceRestore(revision, {
          yes: options.yes,
          projectId: options.project,
        });
      },
    );

  source
    .command("pull")
    .description("Download cloud workspace sources to the local repo")
    .action(async () => {
      await runSourcePull();
    });

  source
    .command("download")
    .description("Download saved Code workspace as a zip file")
    .requiredOption("-o, --output <path>", "Write zip to this path")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(async (options: { output: string; project?: string }) => {
      await runSourceDownload({
        output: options.output,
        projectId: options.project,
      });
    });

  const flow = program
    .command("flow")
    .description("Export and import the project's conversation flow");

  flow
    .command("export")
    .description(
      "Write voicethere.flow.json (and the mocks file, if any) from the cloud project",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--out <path>", "Output path", "voicethere.flow.json")
    .action(async (options: { project?: string; out: string }) => {
      await runFlowExport({ projectId: options.project, out: options.out });
    });

  flow
    .command("import")
    .description("Validate a flow file and save it to the cloud project")
    .argument("<file>", "Flow file, e.g. voicethere.flow.json")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(async (file: string, options: { project?: string }) => {
      await runFlowImport(file, { projectId: options.project });
    });

  program
    .command("deploy")
    .description("Promote (if needed) and roll out to cloud runners")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option(
      "--build-id <id>",
      "Build UUID (default: active or newest passed build)",
    )
    .option(
      "--mode <mode>",
      "Rollout mode: drain (calls in progress finish on the previous version, up to 9 min) or force (ends calls in progress right away)",
      "drain",
    )
    .option("--wait", "Poll until deployment completes or fails")
    .option(
      "--canary-pods <n>",
      "Deploy --build-id as a canary on n pods (Advanced and Ultimate plans); the rest of the pods stay on the stable build",
    )
    .option(
      "--routing <mode>",
      "Canary routing: round-robin or customer-context",
    )
    .option(
      "--context-field <name>",
      "Customer context field that picks the build (required with --routing customer-context)",
    )
    .option(
      "--auto-abort-rate <pct>",
      "Abort the canary when its failure rate passes this percent",
    )
    .option(
      "--auto-abort-min-sessions <n>",
      "Ended sessions needed before auto-abort can trigger",
    )
    .option("--no-auto-abort", "Never abort the canary automatically")
    .option(
      "--max-flow-error-rate <pct>",
      "Abort the canary when its flow error rate passes this percent (0 to 100)",
    )
    .option(
      "--flow-error-mode <mode>",
      "How the flow error limit is read: delta (above the stable build's rate, default) or absolute",
    )
    .action(
      async (options: {
        project?: string;
        buildId?: string;
        mode?: string;
        wait?: boolean;
        canaryPods?: string;
        routing?: string;
        contextField?: string;
        autoAbortRate?: string;
        autoAbortMinSessions?: string;
        autoAbort?: boolean;
        maxFlowErrorRate?: string;
        flowErrorMode?: string;
      }) => {
        const mode = parseDeployMode(options.mode);
        await runDeploy({
          projectId: options.project,
          buildId: options.buildId,
          mode,
          wait: options.wait,
          canaryPods: options.canaryPods,
          routing: options.routing,
          contextField: options.contextField,
          autoAbortRate: options.autoAbortRate,
          autoAbortMinSessions: options.autoAbortMinSessions,
          autoAbort: options.autoAbort,
          maxFlowErrorRate: options.maxFlowErrorRate,
          flowErrorMode: options.flowErrorMode,
        });
      },
    );

  program
    .command("undeploy")
    .description("Remove runner deployments for a project from the cluster")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--wait", "Poll until undeploy completes or fails")
    .action(async (options: { project?: string; wait?: boolean }) => {
      await runUndeploy({
        projectId: options.project,
        wait: options.wait,
      });
    });

  const deployments = program
    .command("deployments")
    .description("Deployment history for the active project");

  deployments
    .command("list")
    .description(
      "List recent deployments with status and duration (newest first)",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--limit <n>", "Max rows, 1 to 50", "20")
    .option(
      "--before <ISO>",
      "Only deployments started before this ISO 8601 time (use the printed next: value to page)",
    )
    .option("--json", "Output JSON")
    .action(
      async (options: {
        project?: string;
        limit?: string;
        before?: string;
        json?: boolean;
      }) => {
        await runDeploymentsList({
          projectId: options.project,
          limit: options.limit ? Number(options.limit) : undefined,
          before: options.before,
          json: options.json,
        });
      },
    );

  deployments
    .command("show <deploymentId>")
    .description("Show the timeline of one deployment, with UTC timestamps")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--json", "Output JSON")
    .action(
      async (
        deploymentId: string,
        options: { project?: string; json?: boolean },
      ) => {
        await runDeploymentsShow(deploymentId, {
          projectId: options.project,
          json: options.json,
        });
      },
    );

  deployments
    .command("metrics")
    .description(
      "Sessions, failures and failure rate per deployed build (default: last 24 hours)",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--since <window>", "Window length such as 30m, 24h or 7d", "24h")
    .option("--json", "Output JSON")
    .action(
      async (options: { project?: string; since?: string; json?: boolean }) => {
        await runDeploymentsMetrics({
          projectId: options.project,
          since: options.since,
          json: options.json,
        });
      },
    );

  const canary = program
    .command("canary")
    .description(
      "Run a new build on part of your traffic (Advanced and Ultimate plans). Start one with: voicethere deploy --build-id <id> --canary-pods <n>",
    );

  canary
    .command("status")
    .description(
      "Show the canary: builds, pods, traffic share, routing, auto-abort, flow error rates",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--json", "Output JSON")
    .action(async (options: { project?: string; json?: boolean }) => {
      await runCanaryStatus({ projectId: options.project, json: options.json });
    });

  canary
    .command("set")
    .description(
      "Change the running canary's pods, routing or flow error limit",
    )
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--pods <n>", "Number of pods for the canary")
    .option("--routing <mode>", "round-robin or customer-context")
    .option(
      "--context-field <name>",
      "Required with --routing customer-context",
    )
    .option(
      "--max-flow-error-rate <pct>",
      'Abort when the canary flow error rate passes this percent (0 to 100), or "off" to stop checking',
    )
    .option(
      "--flow-error-mode <mode>",
      "delta (above the stable build's rate) or absolute",
    )
    .action(
      async (options: {
        project?: string;
        pods?: string;
        routing?: string;
        contextField?: string;
        maxFlowErrorRate?: string;
        flowErrorMode?: string;
      }) => {
        await runCanarySet({
          projectId: options.project,
          pods: options.pods,
          routing: options.routing,
          contextField: options.contextField,
          maxFlowErrorRate: options.maxFlowErrorRate,
          flowErrorMode: options.flowErrorMode,
        });
      },
    );

  canary
    .command("auto-abort")
    .description("Set when the canary aborts itself, or turn that off")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--rate <pct>", "Failure rate percent that triggers an abort")
    .option("--min-sessions <n>", "Ended sessions needed before it can trigger")
    .option("--off", "Turn auto-abort off")
    .action(
      async (options: {
        project?: string;
        rate?: string;
        minSessions?: string;
        off?: boolean;
      }) => {
        await runCanaryAutoAbort({
          projectId: options.project,
          rate: options.rate,
          minSessions: options.minSessions,
          off: options.off,
        });
      },
    );

  canary
    .command("promote")
    .description("Make the canary build the stable build for all new sessions")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("-y, --yes", "Skip the confirmation prompt")
    .action(async (options: { project?: string; yes?: boolean }) => {
      await runCanaryPromote({ projectId: options.project, yes: options.yes });
    });

  canary
    .command("abort")
    .description("Stop the canary; new sessions go to the stable build")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("-y, --yes", "Skip the confirmation prompt")
    .action(async (options: { project?: string; yes?: boolean }) => {
      await runCanaryAbort({ projectId: options.project, yes: options.yes });
    });

  const topServices = program
    .command("services")
    .description("Build service images locally");

  topServices
    .command("build")
    .description(
      "Build a Docker image locally, push it, and set the service to the pushed digest",
    )
    .argument("<name>", "Service name")
    .option("-f, --file <path>", "Dockerfile", "Dockerfile")
    .option("--context <dir>", "Build context", ".")
    .requiredOption("--push <repo:tag>", "Image reference to push")
    .option("--platform <platform>", "Target platform", "linux/amd64")
    .option("--project <id>", "Project UUID")
    .action(
      async (
        name: string,
        options: {
          file: string;
          context: string;
          push: string;
          platform: string;
          project?: string;
        },
      ) => {
        await runServicesBuild({
          name,
          file: options.file,
          context: options.context,
          push: options.push,
          platform: options.platform,
          projectId: options.project,
        });
      },
    );

  const whatsapp = program
    .command("whatsapp")
    .description("Send WhatsApp template messages");

  whatsapp
    .command("send")
    .description(
      "Send a WhatsApp template message, now or at a later time (up to 30 days ahead)",
    )
    .requiredOption("--connection <id>", "WhatsApp connection id")
    .option("--to <number>", "Recipient phone number in E.164 format")
    .option("--user-key <key>", "Recipient user key (instead of --to)")
    .requiredOption("--template <name>", "Approved template name")
    .requiredOption("--language <code>", "Template language code, e.g. en_US")
    .option(
      "--param <text>",
      "Positional template parameter (repeat for more, in order)",
      collect,
      [],
    )
    .option(
      "--param-name <name=text>",
      "Named template parameter (repeatable)",
      collect,
      [],
    )
    .option(
      "--opt-in-source <source>",
      "Where the consent was recorded; the CLI can only record api opt-ins",
      "api",
    )
    .option("--opt-in-at <iso>", "When consent was given (default: now)")
    .option("--at <iso>", "Send at this time instead of now (ISO 8601)")
    .option("--idempotency-key <key>", "Key that makes retries safe")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .option("--json", "Print the API response as JSON")
    .action(
      async (options: {
        connection: string;
        to?: string;
        userKey?: string;
        template: string;
        language: string;
        param?: string[];
        paramName?: string[];
        optInSource: string;
        optInAt?: string;
        at?: string;
        idempotencyKey?: string;
        project?: string;
        json?: boolean;
      }) => {
        await runWhatsappSend({
          connection: options.connection,
          to: options.to,
          userKey: options.userKey,
          template: options.template,
          language: options.language,
          param: options.param,
          paramName: options.paramName,
          optInSource: options.optInSource,
          optInAt: options.optInAt,
          at: options.at,
          idempotencyKey: options.idempotencyKey,
          projectId: options.project,
          json: options.json,
        });
      },
    );

  whatsapp
    .command("cancel")
    .description("Cancel a scheduled WhatsApp message")
    .argument("<messageId>", "Message id returned by send")
    .option("--project <id>", "Project UUID (default: .voicethere/config.json)")
    .action(async (messageId: string, options: { project?: string }) => {
      await runWhatsappCancel({ messageId, projectId: options.project });
    });

  await program.parseAsync(process.argv);
}

main().catch((error: unknown) => {
  if (error instanceof DeployFailureReported) {
    // The failure was already printed in full.
    process.exitCode = 1;
    return;
  }
  console.error(formatCliError(error));
  process.exitCode = 1;
});
