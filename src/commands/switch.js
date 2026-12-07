import inquirer from "inquirer";
import {
  listIdentities,
  getCurrentBranch,
  checkoutBranch,
  testConnection,
} from "../utils/key.js";
import { green, red, dim } from "../utils/colors.js";
import { applyGitIdentity } from "../utils/settings.js";
import {
  formatIdentityRows,
  formatName,
  formatEmail,
  formatProvider,
} from "../utils/format.js";

export default async function switchKey() {
  const identities = listIdentities();
  if (identities.length === 0) {
    console.log("No identities found. Run `mnl init` first.");
    return;
  }

  const current = await getCurrentBranch();
  const rows = formatIdentityRows(identities);

  const { selected } = await inquirer.prompt([
    {
      type: "list",
      name: "selected",
      message: "Switch to which account?",
      choices: identities.map((i, idx) => ({
        name: `${rows[idx]}${i.username === current ? `  ${green("(current)")}` : ""}`,
        value: i.username,
        short: formatName(i.username),
      })),
    },
  ]);

  if (selected === current) {
    console.log(`Already on ${formatName(selected)}.`);
    return;
  }

  const identity = identities.find((i) => i.username === selected);

  // Checking out the branch swaps in that identity's ~/.ssh/config automatically,
  // since each branch's config was committed at creation time.
  await checkoutBranch(selected);
  const sentEmail = await applyGitIdentity(selected, identity.email);

  console.log(
    `${green("✓")} Switched to ${formatName(selected)} ${formatEmail(identity.email)} ${formatProvider(identity.host)}`
  );
  if (!sentEmail) {
    console.log(dim("  Commits will carry only your username (no email)."));
  }
  console.log(dim("Testing connection..."));
  const result = await testConnection(identity.host);
  console.log(
    result.success
      ? `${green("✓")} ${result.message}`
      : `${red("✗")} ${result.message}`
  );
}
