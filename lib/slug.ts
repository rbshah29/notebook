/** Rules for custom share links (/<slug>). supabase/custom-links.sql enforces the same ones. */
export const SLUG_MIN = 3;
export const SLUG_MAX = 50;
const FORMAT = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const RESERVED = new Set(['share', 'api', 'app', 'admin', 'login', 'logout', 'signup', 'settings', 'account', 'notes', 'new', 'help', 'about']);

/** Tidies what's typed: "My Notes" → "my-notes". Other invalid characters are left for slugError. */
export const normalizeSlug = (value: string) => value.trim().toLowerCase().replace(/[\s_]+/g, '-');

/** Why a (normalized) slug can't be used, or null when it's fine. */
export function slugError(slug: string): string | null {
  if (slug.length < SLUG_MIN) return `Use at least ${SLUG_MIN} characters.`;
  if (slug.length > SLUG_MAX) return `Use at most ${SLUG_MAX} characters.`;
  if (!FORMAT.test(slug)) return 'Use letters, numbers and single dashes, like abcd-1.';
  if (RESERVED.has(slug)) return 'That name is reserved. Try another one.';
  return null;
}
