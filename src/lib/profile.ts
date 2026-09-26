/** The name to show anywhere in the UI — nickname first, then full name, then email. */
export function displayName(p: {
  nickname?: string | null;
  full_name?: string | null;
  email?: string | null;
}): string {
  return p.nickname?.trim() || p.full_name?.trim() || p.email?.trim() || "Unnamed";
}
