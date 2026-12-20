import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

function camel(parts) {
  return parts
    .map((p, i) => (i === 0 ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join("");
}

/** `--no-auto-abort` -> { x: "autoAbort", noX: "noAutoAbort" }, or null. */
function negatedNames(flagSpec) {
  const m = /--no-([a-zA-Z0-9][a-zA-Z0-9-]*)/.exec(flagSpec);
  if (!m) return null;
  const parts = m[1].split("-").filter(Boolean);
  const x = camel(parts);
  return { x, noX: `no${x.charAt(0).toUpperCase()}${x.slice(1)}` };
}

function stringArg(node) {
  if (
    node &&
    (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node))
  ) {
    return node.text;
  }
  return null;
}

function isMethodCall(node, names) {
  return (
    ts.isCallExpression(node) &&
    ts.isPropertyAccessExpression(node.expression) &&
    names.includes(node.expression.name.text)
  );
}

/** Flag text of a `.option(...)`, `.requiredOption(...)` or `new Option(...)`. */
function flagOf(node) {
  if (isMethodCall(node, ["option", "requiredOption"])) {
    return stringArg(node.arguments[0]);
  }
  if (
    ts.isNewExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === "Option"
  ) {
    return stringArg(node.arguments?.[0]);
  }
  return null;
}

/** Negated options defined along the receiver chain below an `.action()` call. */
function chainOptions(actionCall) {
  const found = [];
  let cur = actionCall.expression.expression;
  while (cur) {
    if (ts.isCallExpression(cur)) {
      if (isMethodCall(cur, ["option", "requiredOption"])) {
        const flag = stringArg(cur.arguments[0]);
        if (flag && /--no-/.test(flag)) found.push({ node: cur, flag });
      } else if (isMethodCall(cur, ["addOption"])) {
        const arg = cur.arguments[0];
        if (arg && ts.isNewExpression(arg)) {
          const flag = flagOf(arg);
          if (flag && /--no-/.test(flag)) found.push({ node: arg, flag });
        }
      }
      cur = ts.isPropertyAccessExpression(cur.expression)
        ? cur.expression.expression
        : null;
    } else if (ts.isPropertyAccessExpression(cur)) {
      cur = cur.expression;
    } else {
      cur = null;
    }
  }
  return found;
}

function memberName(node) {
  if (ts.isPropertyAccessExpression(node)) return node.name.text;
  if (ts.isElementAccessExpression(node)) {
    return stringArg(node.argumentExpression);
  }
  return null;
}

function scanCallback(fn, noX, x) {
  const noXNodes = [];
  let readsX = false;
  const visit = (n) => {
    if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
      const name = memberName(n);
      if (name === noX) noXNodes.push(n);
      if (name === x) readsX = true;
    } else if (ts.isBindingElement(n)) {
      const key = n.propertyName ?? n.name;
      const name =
        ts.isIdentifier(key) || ts.isStringLiteral(key) ? key.text : null;
      if (name === noX) noXNodes.push(n);
      if (name === x) readsX = true;
    } else if (ts.isPropertySignature(n)) {
      const name =
        ts.isIdentifier(n.name) || ts.isStringLiteral(n.name)
          ? n.name.text
          : null;
      if (name === noX) noXNodes.push(n);
    }
    ts.forEachChild(n, visit);
  };
  visit(fn);
  return { noXNodes, readsX };
}

export function findNegatedOptionProblems(sourceText, fileName) {
  const sf = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
  );
  const problems = [];
  const covered = new Set();
  const at = (node) =>
    `${fileName}:${sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1}`;

  const visit = (node) => {
    if (isMethodCall(node, ["action"])) {
      const opts = chainOptions(node);
      for (const o of opts) covered.add(o.node);
      if (opts.length > 0) {
        const fn = node.arguments[0];
        if (!fn || !(ts.isArrowFunction(fn) || ts.isFunctionExpression(fn))) {
          problems.push(
            `${at(node)}: cannot check: .action() is not an inline function`,
          );
        } else {
          for (const { flag } of opts) {
            const names = negatedNames(flag);
            if (!names) continue;
            const { noXNodes, readsX } = scanCallback(fn, names.noX, names.x);
            for (const n of noXNodes) {
              problems.push(
                `${at(n)}: ${flag} is stored as "${names.x}", not "${names.noX}"`,
              );
            }
            if (!readsX) {
              problems.push(
                `${at(fn)}: ${flag} is never read as "${names.x}" in the action`,
              );
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);

  const outside = (node) => {
    const flag = flagOf(node);
    if (flag && /--no-/.test(flag) && !covered.has(node)) {
      problems.push(
        `${at(node)}: cannot check: ${flag} is defined outside a chain that ends in .action(...)`,
      );
    }
    ts.forEachChild(node, outside);
  };
  outside(sf);
  return problems;
}

/** Number of `--no-…` option definitions in the source. */
export function countNegatedOptions(sourceText, fileName = "x.ts") {
  const sf = ts.createSourceFile(
    fileName,
    sourceText,
    ts.ScriptTarget.Latest,
    true,
  );
  let count = 0;
  const visit = (node) => {
    const flag = flagOf(node);
    if (flag && /--no-/.test(flag)) count += 1;
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return count;
}

export function listSourceFiles(dir) {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSourceFiles(p));
    else if (entry.name.endsWith(".ts") && !entry.name.endsWith(".test.ts")) {
      out.push(p);
    }
  }
  return out;
}

export function checkSourceTree(dir) {
  const problems = [];
  let negatedOptions = 0;
  for (const file of listSourceFiles(dir)) {
    const text = readFileSync(file, "utf8");
    problems.push(...findNegatedOptionProblems(text, file));
    negatedOptions += countNegatedOptions(text, file);
  }
  return { problems, negatedOptions };
}
