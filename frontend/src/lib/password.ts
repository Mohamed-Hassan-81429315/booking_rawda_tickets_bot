export function passwordChecks(p: string) {
  return [
    { ok: p.length >= 8, label: "8 أحرف على الأقل" },
    { ok: /[a-z]/.test(p) && /[A-Z]/.test(p), label: "حروف كبيرة وصغيرة" },
    { ok: /\d/.test(p), label: "رقم واحد على الأقل" },
    { ok: /[^A-Za-z0-9]/.test(p), label: "رمز خاص (مثل ! أو #)" },
  ];
}

export const STRENGTH = [
  { label: "ضعيفة جدًا", bar: "bg-destructive" },
  { label: "ضعيفة", bar: "bg-destructive" },
  { label: "مقبولة", bar: "bg-amber-500" },
  { label: "جيدة", bar: "bg-primary/80" },
  { label: "قوية", bar: "bg-primary" },
] as const;

export const strengthScore = (p: string) => (p ? passwordChecks(p).filter((c) => c.ok).length : 0);
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const SETS = {
  lower: "abcdefghijkmnopqrstuvwxyz",
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ",
  digit: "23456789",
  symbol: "!@#$%^&*-_+=?",
};

/** Unbiased random integer in [0, max) from the browser's CSPRNG. */
function randInt(max: number): number {
  const limit = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= limit);
  return buf[0] % max;
}

/** Strong password with at least one lowercase, uppercase, digit and symbol. Ambiguous characters (O/0, l/1/I) are left out. */
export function generatePassword(length = 16): string {
  const groups = Object.values(SETS);
  const all = groups.join("");
  const chars = groups.map((g) => g[randInt(g.length)]);
  while (chars.length < length) chars.push(all[randInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
