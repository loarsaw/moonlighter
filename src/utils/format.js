import { PROVIDERS } from "./key.js";
import { bold, dim, cyan, yellow, blue, orange, magenta } from "./colors.js";

const PROVIDER_COLORS = { github: blue, gitlab: orange };

export function providerFor(host) {
  const key = Object.keys(PROVIDERS).find((k) => PROVIDERS[k].host === host);
  return key
    ? { label: PROVIDERS[key].label, color: PROVIDER_COLORS[key] }
    : { label: host, color: magenta };
}

export const formatName = (username) => cyan(bold(username));
const INCOGNITO_TAG = "(incognito)";
export const emailText = (email) => (email ? `<${email}>` : INCOGNITO_TAG);
export const formatEmail = (email) =>
  email ? yellow(emailText(email)) : dim(INCOGNITO_TAG);
export function formatProvider(host) {
  const { label, color } = providerFor(host);
  return color(bold(label));
}

// Returns one aligned, colored line per identity (name, email, provider, host).
// Padding is applied before coloring so ANSI codes don't break alignment.
export function formatIdentityRows(identities) {
  const providers = identities.map((i) => providerFor(i.host));
  const nameWidth = Math.max(...identities.map((i) => i.username.length));
  const emailWidth = Math.max(
    ...identities.map((i) => emailText(i.email).length)
  );
  const labelWidth = Math.max(...providers.map((p) => p.label.length));

  return identities.map(({ username, email, host }, idx) => {
    const { label, color } = providers[idx];
    return [
      cyan(bold(username.padEnd(nameWidth))),
      (email ? yellow : dim)(emailText(email).padEnd(emailWidth)),
      color(bold(label.padEnd(labelWidth))),
      dim(host),
    ].join("  ");
  });
}
