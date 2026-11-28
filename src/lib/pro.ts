export function getProHostEmailSet(): Set<string> {
  const raw = process.env.PRO_HOST_EMAILS || "";
  return new Set(
    raw
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export function isProHostEmail(email?: string | null): boolean {
  if (!email) return false;
  return getProHostEmailSet().has(email.trim().toLowerCase());
}
