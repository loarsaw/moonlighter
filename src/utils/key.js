import { execFile as execFileCb } from "node:child_process";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  existsSync,
  mkdirSync,
  chmodSync,
  readFileSync,
  writeFileSync,
  appendFileSync,
  readdirSync,
  unlinkSync,
} from "node:fs";
import { platform } from "node:process";

const execFile = promisify(execFileCb);

export const sshPath = join(homedir(), ".ssh");
export const configPath = join(sshPath, "config");
export const signalPath = join(sshPath, "signal");
const gitignorePath = join(sshPath, ".gitignore");

export const RESERVED_NAMES = [
  "root",
  "master",
  "main",
  "config",
  "signal",
  "moonlighter.json",
];

// e.g. "quiet-otter-3f9a" — suggested name for incognito identities.
const ADJECTIVES = [
  "quiet",
  "silent",
  "hidden",
  "shadow",
  "misty",
  "lunar",
  "swift",
  "stray",
  "pale",
  "night",
];
const NOUNS = [
  "otter",
  "fox",
  "moth",
  "raven",
  "owl",
  "lynx",
  "heron",
  "wolf",
  "finch",
  "hare",
];
export function randomUsername() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const suffix = Math.floor(Math.random() * 0x10000)
    .toString(16)
    .padStart(4, "0");
  return `${pick(ADJECTIVES)}-${pick(NOUNS)}-${suffix}`;
}

const git = (args) => execFile("git", args, { cwd: sshPath });

// --- Repo setup ----------------------------------------------------------

export async function ensureGitRepo() {
  if (!existsSync(sshPath)) {
    mkdirSync(sshPath, { recursive: true });
    if (platform !== "win32") {
      chmodSync(sshPath, 0o700);
    }
  }

  if (existsSync(join(sshPath, ".git"))) {
    // Migration: if signal is still tracked by git, stop tracking it.
    // signal must be a plain file that never reverts on branch checkout —
    // it's a global registry, not per-identity state.
    try {
      await git(["rm", "--cached", "signal", "-q"]);
      await git([
        "commit",
        "-m",
        "untrack signal (moonlighter migration)",
        "--allow-empty",
      ]);
    } catch {
      // already untracked — fine
    }
    return { alreadyInitialized: true };
  }

  await execFile("git", ["init", "--initial-branch=root"], { cwd: sshPath });
  if (!existsSync(configPath)) writeFileSync(configPath, "", "utf8");
  if (!existsSync(signalPath)) writeFileSync(signalPath, "", "utf8");

  // Only track config and .gitignore — never signal or private keys.
  writeFileSync(
    gitignorePath,
    "# moonlighter: only config is tracked per branch\nsignal\n*.pub\n*\n!config\n!.gitignore\n",
    "utf8"
  );

  return { alreadyInitialized: false };
}

// --- SSH key generation ---------------------------------------------------

export async function keyGen({ username, email }) {
  // -N "" skips the passphrase prompt so this can run non-interactively.
  // Incognito identities have no email, so the key comment falls back to the
  // username rather than ssh-keygen's default of user@hostname.
  await execFile(
    "ssh-keygen",
    ["-t", "ed25519", "-f", username, "-N", "", "-C", email || username],
    { cwd: sshPath }
  );
}

export function listPublicKeys() {
  if (!existsSync(sshPath)) return [];
  return readdirSync(sshPath).filter((f) => f.endsWith(".pub"));
}

export function deleteKeyFiles(id) {
  for (const file of [id, `${id}.pub`]) {
    const filePath = join(sshPath, file);
    if (existsSync(filePath)) unlinkSync(filePath);
  }
}

// --- ssh config ------------------------------------------------------------

export const PROVIDERS = {
  github: { label: "GitHub", host: "github.com" },
  gitlab: { label: "GitLab", host: "gitlab.com" },
};

const MARKER_START = "# >>> moonlighter identity >>>";
const MARKER_END = "# <<< moonlighter identity <<<";

export function writeConfig(id, host) {
  const block = `${MARKER_START}
Host ${host}
  HostName ${host}
  User git
  IdentityFile ~/.ssh/${id}
  IdentitiesOnly yes
${MARKER_END}`;

  let existing = existsSync(configPath) ? readFileSync(configPath, "utf8") : "";
  const blockRegex = new RegExp(`${MARKER_START}[\\s\\S]*?${MARKER_END}`, "m");

  if (blockRegex.test(existing)) {
    existing = existing.replace(blockRegex, block);
  } else {
    existing = existing.trim() + (existing.trim() ? "\n\n" : "") + block + "\n";
  }

  writeFileSync(configPath, existing, "utf8");
}

// --- signal file (username,email registry) ---------------------------------
// signal is intentionally NOT committed to git — it's a plain append-only file
// so it survives branch switches unchanged.

// host defaults to github.com so pre-existing signal files (written before
// multi-provider support) keep working without a migration step.
export function writeSignal(username, email, host = "github.com") {
  writeFileSync(signalPath, `${username},${email},${host}\n`, "utf8");
}

export function appendSignal(username, email, host = "github.com") {
  appendFileSync(signalPath, `${username},${email},${host}\n`, "utf8");
}

export function listIdentities() {
  if (!existsSync(signalPath)) return [];
  return readFileSync(signalPath, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [username, email, host] = line.split(",");
      return { username, email, host: host || "github.com" };
    });
}

export function removeSignalEntry(username) {
  const remaining = listIdentities().filter((i) => i.username !== username);
  const content = remaining
    .map((i) => `${i.username},${i.email},${i.host}\n`)
    .join("");
  writeFileSync(signalPath, content, "utf8");
  return remaining;
}

// --- git branches (one per identity) ----------------------------------------

export async function getCurrentBranch() {
  const { stdout } = await git(["branch", "--show-current"]);
  return stdout.trim();
}

export async function branchExists(name) {
  const { stdout } = await git(["branch", "--list", name]);
  return stdout.trim().length > 0;
}

export async function createBranch(username) {
  await git(["checkout", "-b", username]);
}

export async function checkoutBranch(username) {
  await git(["checkout", username]);
}

export async function deleteBranch(username) {
  await git(["branch", "-D", username]);
}

// Only commit config — never signal
// Uses a fixed author so these internal commits never depend on (or fail
// because of) the user's global git identity.
export async function commitAll(message) {
  await git(["add", "config"]);
  await git([
    "-c",
    "user.name=moonlighter",
    "-c",
    "user.email=moonlighter@localhost",
    "commit",
    "-m",
    message,
    "--allow-empty",
  ]);
}

// --- git identity (global user.name / user.email) ---------------------------

// An empty email is written explicitly (rather than unset) so git records
// "name <>" instead of auto-detecting user@hostname.
export async function setGitIdentity(name, email) {
  await execFile("git", ["config", "--global", "user.name", name]);
  await execFile("git", ["config", "--global", "user.email", email || ""]);
}

// --- connection check --------------------------------------------------------

// Success detection differs by provider
const SUCCESS_STRINGS = ["successfully authenticated", "welcome to gitlab"];

export async function testConnection(host = "github.com") {
  try {
    const { stdout, stderr } = await execFile("ssh", ["-T", `git@${host}`]);
    return { success: true, message: (stdout || stderr).trim() };
  } catch (err) {
    const output = (err.stderr || err.message || "").trim();
    return {
      success: SUCCESS_STRINGS.some((s) => output.toLowerCase().includes(s)),
      message: output,
    };
  }
}
