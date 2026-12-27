/** Rensar påbörjade fystest. Används när allt annat nollställs. */
export function clearDrafts() {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('form30:fystest:')).forEach((k) => localStorage.removeItem(k));
  } catch { /* Lagringen är spärrad. */ }
}
