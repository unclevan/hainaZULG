export function readDraft<T>(key: string): T | undefined {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) as T : undefined; }
  catch { return undefined; }
}

export function writeDraft(key: string, value: unknown): boolean {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; }
  catch { return false; }
}

export function clearDraft(key: string) {
  try { localStorage.removeItem(key); }
  catch { /* unavailable storage */ }
}
