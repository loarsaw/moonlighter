// Minimal ANSI color helper (no dependency; works on Node 18+).
// Colors are disabled when output isn't a TTY or NO_COLOR is set.
const enabled =
  process.stdout.isTTY &&
  !("NO_COLOR" in process.env) &&
  process.env.TERM !== "dumb";

const wrap = (open, close) => (text) =>
  enabled ? `\x1b[${open}m${text}\x1b[${close}m` : String(text);

export const bold = wrap(1, 22);
export const dim = wrap(2, 22);
export const green = wrap(32, 39);
export const yellow = wrap(33, 39);
export const cyan = wrap(36, 39);
export const magenta = wrap(35, 39);
export const blue = wrap(34, 39);
export const orange = wrap("38;5;208", 39);
export const red = wrap(31, 39);
