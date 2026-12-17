export type ThemePreference = 'system' | 'light' | 'dark';

export const THEME_KEY = 'notebook:theme';

export type Mode = 'light' | 'dark';

/** Color palettes per mode, with [background, accent] for the picker. The colors themselves are in globals.css. */
export const PALETTES = {
  light: [
    { value: 'original', label: 'Original', colors: ['#f4f7f5', '#3b63d9'] },
    { value: 'sand', label: 'Sand', colors: ['#f7f3ec', '#96572f'] },
    { value: 'sage', label: 'Sage', colors: ['#f0f4ed', '#3f7350'] },
    { value: 'mist', label: 'Mist', colors: ['#f1f4f8', '#44699c'] },
  ],
  dark: [
    { value: 'original', label: 'Original', colors: ['#171718', '#82a0ff'] },
    { value: 'sand', label: 'Sand', colors: ['#23201d', '#dba27c'] },
    { value: 'sage', label: 'Sage', colors: ['#1d221f', '#93c3a0'] },
    { value: 'mist', label: 'Mist', colors: ['#1e2229', '#94b5de'] },
    { value: 'lilac', label: 'Lilac', colors: ['#221f26', '#c2a5de'] },
  ],
};
/** Followed by the mode: each one remembers its own palette. */
const PALETTE_KEY = 'notebook:palette:';
const names = (mode: Mode) => PALETTES[mode].map((p) => p.value);

/**
 * Runs inline in <head> before first paint so the page never flashes the wrong theme.
 * Keep it dependency-free; it is serialized as a string.
 */
export const themeScript = `(function(){try{
var k='${THEME_KEY}',m=window.matchMedia('(prefers-color-scheme: dark)');
function apply(){var p=JSON.parse(localStorage.getItem(k)||'"system"');
var d=p==='dark'||(p==='system'&&m.matches);
var t=d?'dark':'light',e=document.documentElement.dataset;e.theme=t;
var c=JSON.parse(localStorage.getItem('${PALETTE_KEY}'+t)||'"original"');
e.palette=${JSON.stringify({ light: names('light'), dark: names('dark') })}[t].indexOf(c)<0?'original':c;}
apply();m.addEventListener('change',apply);window.__applyTheme=apply;
}catch(e){}})();`;

export function applyTheme(pref: ThemePreference) {
  try {
    window.localStorage.setItem(THEME_KEY, JSON.stringify(pref));
  } catch {}
  const w = window as Window & { __applyTheme?: () => void };
  if (w.__applyTheme) return w.__applyTheme();
  const dark = pref === 'dark' ||
    (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

export function readTheme(): ThemePreference {
  try {
    return JSON.parse(window.localStorage.getItem(THEME_KEY) ?? '"system"');
  } catch {
    return 'system';
  }
}

/** Saves the palette for a mode; it shows right away if that mode is on. */
export function applyPalette(mode: Mode, palette: string) {
  try {
    window.localStorage.setItem(PALETTE_KEY + mode, JSON.stringify(palette));
  } catch {}
  if (document.documentElement.dataset.theme === mode) document.documentElement.dataset.palette = palette;
}

export function readPalette(mode: Mode): string {
  try {
    const saved = JSON.parse(window.localStorage.getItem(PALETTE_KEY + mode) ?? '"original"');
    // A saved palette may no longer exist.
    return names(mode).includes(saved) ? saved : 'original';
  } catch {
    return 'original';
  }
}
