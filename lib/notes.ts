import type { JSONContent } from '@tiptap/react';
import { getSupabase } from '@/lib/supabase';

export type Note = {
  id: string;
  title: string;
  content: JSONContent | string | null;
  updated_at: string;
  /** Set while the note is shared publicly; anyone with the link can read it. */
  share_token?: string | null;
  /** Optional custom name for the public link (/<share_slug>). Only set while share_token is. */
  share_slug?: string | null;
  /** PIN-locked: content is null here and only comes back from unlockNote() with the PIN. */
  is_locked?: boolean;
};

export type NotePatch = Partial<Pick<Note, 'title' | 'content' | 'updated_at'>>;

/** Id of the in-memory scratchpad. It is never written to Supabase and is gone on refresh. */
export const SCRATCH_ID = 'scratchpad';

const BASE_COLUMNS = 'id, title, content, updated_at';
/** Columns added by optional migrations; each is dropped if its migration hasn't been run. */
const OPTIONAL_COLUMNS = new Set(['share_token', 'share_slug', 'is_locked']);
const columns = () => [BASE_COLUMNS, ...OPTIONAL_COLUMNS].join(', ');

/** False until supabase/sharing-and-images.sql has been run (the share_token column is missing). */
export let sharingAvailable = true;
/** False until supabase/custom-links.sql has been run (the share_slug column is missing). */
export let customLinksAvailable = true;
/** False until supabase/note-locks.sql has been run (the is_locked column is missing). */
export let lockingAvailable = true;

export async function fetchNotes() {
  for (;;) {
    const result = await getSupabase().from('documents').select(columns()).order('updated_at', { ascending: false })
      .overrideTypes<Note[], { merge: false }>();
    // 42703 = undefined column: that migration hasn't been run. Keep the app working without it.
    const missing = result.error?.code === '42703'
      ? [...OPTIONAL_COLUMNS].find((c) => result.error!.message.includes(c))
      : undefined;
    if (!missing) return result;
    OPTIONAL_COLUMNS.delete(missing);
    if (missing === 'share_token') sharingAvailable = false;
    if (missing === 'share_slug') customLinksAvailable = false;
    if (missing === 'is_locked') lockingAvailable = false;
  }
}

export async function createNote(fields: Pick<Note, 'title' | 'content'> = { title: '', content: null }) {
  return getSupabase().from('documents').insert(fields).select(columns()).single()
    .overrideTypes<Note, { merge: false }>();
}

export async function updateNote(id: string, patch: NotePatch) {
  return getSupabase().from('documents').update(patch).eq('id', id);
}

export async function deleteNote(id: string) {
  return getSupabase().from('documents').delete().eq('id', id);
}

/** Turns public sharing on (a fresh random token) or off (null). */
export async function setShareToken(id: string, token: string | null) {
  return getSupabase().from('documents').update({ share_token: token }).eq('id', id);
}

/** Sets or clears (null) the custom name of a note that is already shared. */
export async function setShareSlug(id: string, slug: string | null) {
  return getSupabase().from('documents').update({ share_slug: slug }).eq('id', id);
}

export type SharedNote = Pick<Note, 'title' | 'content' | 'updated_at'>;

/** Reads a shared note by its token. Works signed out; returns null data for unknown tokens. */
export async function fetchSharedNote(token: string) {
  const { data, error } = await getSupabase().rpc('get_shared_note', { token });
  return { data: data as SharedNote | null, error };
}

/** Reads a shared note by its custom name. */
export async function fetchSharedNoteBySlug(slug: string) {
  const { data, error } = await getSupabase().rpc('get_shared_note_by_slug', { slug });
  return { data: data as SharedNote | null, error };
}

export type ShareState = { share_token: string | null; share_slug: string | null };

/** The link to hand out: the custom one if there is one. */
export const shareUrl = ({ share_token, share_slug }: ShareState) =>
  `${window.location.origin}/${share_slug ?? `share#${share_token}`}`;

const TEXT_BLOCKS = new Set(['paragraph', 'heading', 'codeBlock', 'detailsSummary']);

/** Flattens Tiptap JSON into plain text, separating blocks with newlines. */
export function toPlainText(content: Note['content']): string {
  if (!content) return '';
  if (typeof content === 'string') return content.replace(/<[^>]+>/g, ' ');
  const out: string[] = [];
  const walk = (node: JSONContent) => {
    if (node.type === 'text') out.push(node.text ?? '');
    else if (node.type === 'hardBreak') out.push('\n');
    node.content?.forEach(walk);
    if (TEXT_BLOCKS.has(node.type ?? '')) out.push('\n');
  };
  walk(content);
  return out.join('').replace(/\n{2,}/g, '\n').trim();
}

const DAY = 86_400_000;

/** Compact timestamp for lists: "Just now", "5m ago", "Yesterday", "Mar 4". */
export function formatRelative(iso: string, now = Date.now()): string {
  const date = new Date(iso);
  const diff = now - date.getTime();
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  if (date.getTime() >= startOfToday) {
    return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
  if (date.getTime() >= startOfToday - DAY) return 'Yesterday';
  if (diff < 6 * DAY) return date.toLocaleDateString(undefined, { weekday: 'long' });
  const sameYear = date.getFullYear() === new Date(now).getFullYear();
  return date.toLocaleDateString(undefined, {
    month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }),
  });
}

export function formatFull(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium', timeStyle: 'short',
  });
}
