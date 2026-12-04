import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { getTemplate } from "@voicethere/agent/templates";

import {
  buildCustomerPackageJson,
  CUSTOMER_AGENT_VERSION,
  mergeScripts,
} from "./customer-package-json.js";

describe("CUSTOMER_AGENT_VERSION", () => {
  it("matches the @voicethere/agent dependency of the CLI", () => {
    const pkg = JSON.parse(
      readFileSync(new URL("../../package.json", import.meta.url), "utf8"),
    ) as { dependencies: Record<string, string> };
    expect(pkg.dependencies["@voicethere/agent"]).toBe(CUSTOMER_AGENT_VERSION);
  });

  it("matches the installed @voicethere/agent whose templates init copies", () => {
    const installed = JSON.parse(
      readFileSync(
        path.join(process.cwd(), "node_modules/@voicethere/agent/package.json"),
        "utf8",
      ),
    ) as { version: string };
    expect(installed.version).toBe(CUSTOMER_AGENT_VERSION);
  });

  it("pins ^0.41.0 in a language-switch workspace", () => {
    const parsed = JSON.parse(
      buildCustomerPackageJson({
        templateId: "language-switch",
        entryPath: "language-switch/agent.ts",
      }),
    ) as { dependencies: Record<string, string> };
    expect(parsed.dependencies["@voicethere/agent"]).toBe("^0.41.0");
  });
});

type ParsedPackage = {
  dependencies: Record<string, string>;
  devDependencies?: Record<string, string>;
  scripts: Record<string, string>;
};

describe("buildCustomerPackageJson test setup", () => {
  it("writes the flow-agent devDependencies and test script from the registry", () => {
    const template = getTemplate("flow-agent");
    const parsed = JSON.parse(
      buildCustomerPackageJson({
        templateId: "flow-agent",
        entryPath: template.entry,
      }),
    ) as ParsedPackage;
    expect(template.devDependencies).toBeDefined();
    expect(parsed.devDependencies).toEqual(template.devDependencies);
    expect(parsed.scripts.test).toBe(template.scripts?.test);
    expect(parsed.scripts.test).toContain("jest");
    expect(parsed.scripts.build).toContain(template.entry);
    expect(parsed.scripts.deploy).toBe("voicethere deploy --wait");
  });

  it("leaves a template without tests unchanged: no devDependencies, no test script", () => {
    const parsed = JSON.parse(
      buildCustomerPackageJson({
        templateId: "echo",
        entryPath: "echo/agent.ts",
      }),
    ) as ParsedPackage;
    expect(parsed.devDependencies).toBeUndefined();
    expect(parsed.scripts.test).toBeUndefined();
  });

  it("blank has no devDependencies and no test script", () => {
    const parsed = JSON.parse(
      buildCustomerPackageJson({ templateId: "blank", entryPath: "agent.ts" }),
    ) as ParsedPackage;
    expect(parsed.devDependencies).toBeUndefined();
    expect(parsed.scripts.test).toBeUndefined();
  });
});

// Lockstep with the agent's mergeScripts (`test/template-package-json.test.ts`
// in @voicethere/agent): a fixed script wins over a template script of the same name.
describe("mergeScripts", () => {
  it("keeps the fixed script when a template script has the same name", () => {
    expect(
      mergeScripts(
        { build: "fixed build", deploy: "fixed deploy" },
        { build: "template build", test: "jest" },
      ),
    ).toEqual({ build: "fixed build", deploy: "fixed deploy", test: "jest" });
  });

  it("returns the fixed scripts when the template has none", () => {
    expect(mergeScripts({ build: "b" }, undefined)).toEqual({ build: "b" });
  });
});
