'use client';
import { useSyncExternalStore } from 'react';
import type { Mode } from '@/lib/theme';

const currentMode = (): Mode => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');

function subscribeMode(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

/** The mode on screen now, including when "System" follows the OS. */
export const useMode = () => useSyncExternalStore(subscribeMode, currentMode, () => 'light' as Mode);
