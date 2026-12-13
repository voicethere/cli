import { isInteractive, promptConfirmText } from "./prompt.js";

/**
 * Confirms a destructive action. `--yes` skips the prompt; without a TTY and without `--yes` it
 * refuses instead of guessing.
 */
export async function confirmDestructive(
  what: string,
  options: { yes?: boolean },
): Promise<void> {
  if (options.yes) return;
  if (!isInteractive()) {
    throw new Error(
      `Refusing to ${what} without confirmation. Re-run in a TTY or pass --yes.`,
    );
  }
  await promptConfirmText(`Type "yes" to ${what}: `, "yes");
}
