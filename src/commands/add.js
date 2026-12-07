import inquirer from "inquirer";
import {
  keyGen,
  listPublicKeys,
  writeConfig,
  appendSignal,
  createBranch,
  commitAll,
  branchExists,
  RESERVED_NAMES,
  PROVIDERS,
  randomUsername,
} from "../utils/key.js";
import { applyGitIdentity } from "../utils/settings.js";
import { green, dim } from "../utils/colors.js";
import { formatName, formatEmail, formatProvider } from "../utils/format.js";

export default async function addKey(options = {}) {
  const { provider } = await inquirer.prompt([
    {
      type: "list",
      name: "provider",
      message: "Which provider is this identity for?",
      choices: Object.entries(PROVIDERS).map(([key, p]) => ({
        name: p.label,
        value: key,
      })),
    },
  ]);
  const host = PROVIDERS[provider].host;

  let incognito = Boolean(options.incognito);
  if (!incognito) {
    ({ incognito } = await inquirer.prompt([
      {
        type: "list",
        name: "incognito",
        message: "Identity type",
        choices: [
          { name: "Normal (username + email)", value: false },
          { name: "Incognito (any username, no email)", value: true },
        ],
      },
    ]));
  }

  const answers = await inquirer.prompt([
    {
      type: "input",
      name: "username",
      message: incognito
        ? "Enter a username (or keep the random one):"
        : "Enter your username:",
      default: incognito ? randomUsername() : undefined,
      validate: async (input) => {
        if (!input) return "Username is required.";
        if (RESERVED_NAMES.includes(input))
          return `"${input}" is reserved, pick another name.`;
        if (await branchExists(input))
          return `An identity named "${input}" already exists. Use "mnl switch" instead.`;
        return true;
      },
    },
    {
      type: "input",
      name: "email",
      message: "Enter your email:",
      when: () => !incognito,
      validate: (input) =>
        /\S+@\S+\.\S+/.test(input) ? true : "Please enter a valid email.",
    },
  ]);
  if (incognito) answers.email = "";

  const { choice } = await inquirer.prompt([
    {
      type: "list",
      name: "choice",
      message: "SSH Key",
      choices: ["Create SSH Key", "Use Existing"],
    },
  ]);

  let keyId = answers.username;

  if (choice === "Create SSH Key") {
    console.log("Generating key...");
    await keyGen(answers);
  } else {
    const files = listPublicKeys();
    if (files.length === 0) {
      console.log(
        "No existing .pub files found in ~/.ssh — generating a new key instead."
      );
      await keyGen(answers);
    } else {
      const { selectedFile } = await inquirer.prompt([
        {
          type: "list",
          name: "selectedFile",
          message: "Select a key:",
          choices: files,
        },
      ]);
      keyId = selectedFile.replace(".pub", "");
    }
  }

  await createBranch(answers.username);
  writeConfig(keyId, host);
  appendSignal(answers.username, answers.email, host);
  await commitAll(answers.username);
  const sentEmail = await applyGitIdentity(answers.username, answers.email);

  console.log(
    `\n${green("✓")} Added and switched to ${formatName(answers.username)} ${formatEmail(answers.email)} ${formatProvider(host)}`
  );
  if (!sentEmail) {
    console.log(dim("  Commits will carry only your username (no email)."));
  }
  if (choice === "Create SSH Key") {
    console.log(
      `Add this key to ${PROVIDERS[provider].label}: cat ~/.ssh/${keyId}.pub — then paste it under Settings → SSH keys.`
    );
  }
}
