/** Lower-cases and strips accents so "zan" finds "Žaneta" and "kral" finds "Kráľová". */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

export function matchesSearch(name: string, query: string): boolean {
  const q = normalizeSearch(query);
  return !q || normalizeSearch(name).includes(q);
}
