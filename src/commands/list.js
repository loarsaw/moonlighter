import { listIdentities, getCurrentBranch } from "../utils/key.js";
import { bold, green } from "../utils/colors.js";
import { formatIdentityRows } from "../utils/format.js";

export default async function listKeys() {
  const identities = listIdentities();
  if (identities.length === 0) {
    console.log("No identities found. Run `mnl init` first.");
    return;
  }

  const current = await getCurrentBranch();
  const rows = formatIdentityRows(identities);

  console.log(`\n${bold("Saved identities:")}\n`);
  identities.forEach(({ username }, idx) => {
    const active = username === current;
    const marker = active ? green("→") : " ";
    const suffix = active ? `  ${green("(active)")}` : "";
    console.log(`${marker} ${rows[idx]}${suffix}`);
  });
  console.log("");
}
