'use client';
import { useSyncExternalStore } from 'react';
import SharedNotePage from '@/components/SharedNotePage';

const subscribe = (onChange: () => void) => {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
};

/**
 * A shared note at its random link. The token is in the URL hash (/share#<token>), so it is never
 * sent to the server or logged; the page itself is static.
 */
export default function SharePage() {
  const token = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => null);
  return <SharedNotePage key={token} link={token === null ? null : { token }} />;
}
