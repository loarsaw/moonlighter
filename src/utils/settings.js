import { join } from "node:path";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { sshPath, setGitIdentity } from "./key.js";

// Stored next to `signal` and, like it, untracked by the ~/.ssh git repo
// (.gitignore ignores everything but config), so it survives branch switches.
const settingsPath = join(sshPath, "moonlighter.json");

const DEFAULTS = {
  // When true, commits carry only user.name; user.email is left empty.
  hideEmail: false,
};

export function readSettings() {
  if (!existsSync(settingsPath)) return { ...DEFAULTS };
  try {
    return { ...DEFAULTS, ...JSON.parse(readFileSync(settingsPath, "utf8")) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function writeSettings(settings) {
  writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n", "utf8");
}

// Sets global git user.name / user.email for an identity, honouring the
// hideEmail setting. Returns the email actually written ("" when hidden).
export async function applyGitIdentity(username, email) {
  const effective = readSettings().hideEmail ? "" : email || "";
  await setGitIdentity(username, effective);
  return effective;
}
