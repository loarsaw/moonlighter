import inquirer from "inquirer";
import { listIdentities, getCurrentBranch } from "../utils/key.js";
import {
  readSettings,
  writeSettings,
  applyGitIdentity,
} from "../utils/settings.js";
import { bold, green, dim } from "../utils/colors.js";

export default async function settings(options = {}) {
  const current = readSettings();
  let hideEmail;

  if (options.hideEmail && options.showEmail) {
    throw new Error("Use either --hide-email or --show-email, not both.");
  } else if (options.hideEmail || options.showEmail) {
    hideEmail = Boolean(options.hideEmail);
  } else {
    ({ hideEmail } = await inquirer.prompt([
      {
        type: "list",
        name: "hideEmail",
        message: "What should commits include?",
        default: current.hideEmail,
        choices: [
          { name: "Username and email", value: false },
          { name: "Username only (no email)", value: true },
        ],
      },
    ]));
  }

  writeSettings({ ...current, hideEmail });
  console.log(
    `${green("✓")} ${bold("Commits will include:")} ${
      hideEmail ? "username only" : "username and email"
    }`
  );

  // Apply right away to the active identity, so the change doesn't wait for
  // the next `mnl switch`.
  const active = await getCurrentBranch().catch(() => "");
  const identity = listIdentities().find((i) => i.username === active);
  if (identity) {
    await applyGitIdentity(identity.username, identity.email);
    console.log(
      dim(`  Applied to the active identity "${identity.username}".`)
    );
  }
}
