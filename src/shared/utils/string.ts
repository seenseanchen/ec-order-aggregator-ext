export function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

export function includesNormalizedText(haystack: string, needles: string[]): boolean {
  const normalizedHaystack = normalizeWhitespace(haystack).toLowerCase();
  return needles.some((needle) => normalizedHaystack.includes(normalizeWhitespace(needle).toLowerCase()));
}

