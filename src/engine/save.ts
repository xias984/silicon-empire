import { sanitizeState } from './state';
import type { GameState } from './types';

const SAVE_KEY = 'silicon-empire-save-v1';

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToUtf8(b64: string): string {
  const bin = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function saveToStorage(state: GameState): boolean {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadFromStorage(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return sanitizeState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearStorage(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* ignore */
  }
}

export function exportSave(state: GameState): string {
  return utf8ToBase64(JSON.stringify(state));
}

/** Returns a sanitized state, or throws with an Italian error message. */
export function importSave(encoded: string): GameState {
  const trimmed = encoded.trim();
  if (!trimmed) throw new Error('Stringa di salvataggio vuota.');
  let parsed: unknown;
  try {
    parsed = JSON.parse(base64ToUtf8(trimmed));
  } catch {
    throw new Error('Salvataggio non valido o corrotto.');
  }
  if (!parsed || typeof parsed !== 'object' || !('businesses' in parsed)) {
    throw new Error('Il salvataggio non sembra di SILICON EMPIRE.');
  }
  return sanitizeState(parsed);
}
