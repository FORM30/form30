/** För- och efternamnet under namnet i topplistan. Bara i vyerna för den som ansvarar för gruppen. */
export function FullName({ of: { name, full_name: full } }: { of: { name: string; full_name?: string | null } }) {
  if (full === undefined || full === name) return null;
  return <span className={`block truncate text-sm ${full ? '' : 'text-muted'}`}>{full ?? 'Har inte skrivit sitt namn än'}</span>;
}
