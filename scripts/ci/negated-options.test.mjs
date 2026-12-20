import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  checkSourceTree,
  findNegatedOptionProblems,
} from "./negated-options.mjs";

const srcDir = fileURLToPath(new URL("../../src", import.meta.url));

function chain(flag, action) {
  return `program.command("c").option("${flag}", "d").action(${action});`;
}

const problems = (src) => findNegatedOptionProblems(src, "f.ts");

describe("source tree", () => {
  it("reads every --no-x option as x", () => {
    const { problems: found, negatedOptions } = checkSourceTree(srcDir);
    expect(found).toEqual([]);
    expect(negatedOptions).toBeGreaterThan(0);
  });
});

describe("findNegatedOptionProblems", () => {
  it("flags options.noLink", () => {
    const out = problems(
      chain(
        "--no-link",
        "async (options: { link?: boolean }) => { run(!options.noLink); }",
      ),
    );
    expect(out.join("\n")).toMatch(/noLink/);
  });

  it("flags a noLink type member", () => {
    const out = problems(
      chain(
        "--no-link",
        "async (options: { noLink?: boolean }) => { run(options.link); }",
      ),
    );
    expect(out.join("\n")).toMatch(/noLink/);
  });

  it("flags a destructured noLink", () => {
    const out = problems(
      chain("--no-link", "async ({ noLink }) => { run(!noLink); }"),
    );
    expect(out.join("\n")).toMatch(/noLink/);
  });

  it('flags options["noLink"]', () => {
    const out = problems(
      chain("--no-link", 'async (options) => { run(options["noLink"]); }'),
    );
    expect(out.join("\n")).toMatch(/noLink/);
  });

  it("flags a flag that is never read", () => {
    const out = problems(
      chain("--no-link", "async (options) => { run(options.other); }"),
    );
    expect(out.join("\n")).toMatch(/never read/);
  });

  it("flags --no-auto-abort read as noAutoAbort", () => {
    const out = problems(
      chain(
        "--no-auto-abort",
        "async (options) => { run(options.noAutoAbort); }",
      ),
    );
    expect(out.join("\n")).toMatch(/noAutoAbort/);
  });

  it("reports cannot check for a named function action", () => {
    const out = problems(chain("--no-link", "handler"));
    expect(out.join("\n")).toMatch(/cannot check/);
  });

  it("reports cannot check for an option outside an action chain", () => {
    const out = problems(
      'const c = program.command("c"); c.option("--no-link", "d");',
    );
    expect(out.join("\n")).toMatch(/cannot check/);
  });

  it("allows a mapped name as an object key", () => {
    expect(
      problems(
        chain(
          "--no-install",
          "async (options) => { run({ noInstall: options.install === false }); }",
        ),
      ),
    ).toEqual([]);
  });

  it("allows autoAbort: options.autoAbort", () => {
    expect(
      problems(
        chain(
          "--no-auto-abort",
          "async (options) => { run({ autoAbort: options.autoAbort }); }",
        ),
      ),
    ).toEqual([]);
  });

  it("allows a destructured link", () => {
    expect(
      problems(
        chain("--no-link", "async ({ link }) => { run(link !== false); }"),
      ),
    ).toEqual([]);
  });
});
