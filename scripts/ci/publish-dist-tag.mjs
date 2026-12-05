#!/usr/bin/env node
// Prints the npm dist-tag to publish VERSION under.
//   latest    VERSION is a stable release greater than the current latest (or none exists)
//   next      VERSION is a prerelease
//   backport  VERSION is a stable release that is not greater than the current latest
// Usage: node scripts/ci/publish-dist-tag.mjs <version> [current-latest]
// Without the second argument, the current latest comes from `npm view`.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const SEMVER =
  /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z.-]+)?$/;

export function parseSemver(v) {
  const m = SEMVER.exec(String(v ?? "").trim());
  if (!m) throw new Error(`Not a semver version: ${v}`);
  return { core: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ?? null };
}

// Compares the numeric core only; callers handle prereleases before comparing.
function compareCore(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a.core[i] !== b.core[i]) return a.core[i] > b.core[i] ? 1 : -1;
  }
  return 0;
}

export function chooseTag(version, currentLatest) {
  const next = parseSemver(version);
  if (next.pre !== null) return "next";
  const cur = currentLatest ? String(currentLatest).trim() : "";
  if (!cur) return "latest";
  const current = parseSemver(cur);
  // A prerelease can only appear as latest by mistake; any stable release beats it.
  if (current.pre !== null) return compareCore(next, current) >= 0 ? "latest" : "backport";
  return compareCore(next, current) > 0 ? "latest" : "backport";
}

function runNpmView(pkg) {
  return execFileSync("npm", ["view", pkg, "dist-tags.latest", "--prefer-online"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

// Returns the current latest version, "" only when the package was never published
// (E404). Any other failure throws: a failed read is not "absent".
export function currentLatestFromNpm(pkg, run = runNpmView) {
  try {
    return String(run(pkg)).trim();
  } catch (err) {
    const stderr = String(err?.stderr ?? "");
    const stdout = String(err?.stdout ?? "");
    if (/E404/.test(stderr) || /E404/.test(stdout)) return "";
    const firstLine = stderr.split("\n").find((l) => l.trim()) ?? String(err?.message ?? err);
    throw new Error(`npm view ${pkg} failed (status ${err?.status ?? "unknown"}): ${firstLine}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const version = process.argv[2];
  if (!version) {
    console.error("usage: publish-dist-tag.mjs <version> [current-latest]");
    process.exit(2);
  }
  const current =
    process.argv.length > 3 ? process.argv[3] : currentLatestFromNpm("@voicethere/cli");
  process.stdout.write(`${chooseTag(version, current)}\n`);
}
