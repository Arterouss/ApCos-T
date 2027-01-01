const READ_KEY = "nhentaiRead";

export function getNhentaiRead() {
  try {
    return new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]"));
  } catch {
    return new Set();
  }
}

export function markNhentaiRead(id) {
  try {
    const s = getNhentaiRead();
    s.add(String(id));
    localStorage.setItem(READ_KEY, JSON.stringify([...s]));
  } catch {
    // ignore storage quota errors
  }
}

export function isNhentaiRead(id) {
  return getNhentaiRead().has(String(id));
}
