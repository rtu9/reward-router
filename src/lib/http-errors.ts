export function sanitizeErrorMessage(error: unknown, fallback = "REQUEST_FAILED") {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : fallback;
  return raw
    .replace(/((?:password|secret|key|pat|token))\s*[=:]\s*[^;\s,]+/gi, "$1=[REDACTED]")
    .replace(/Bearer\s+[A-Za-z0-9._~+/=-]+/gi, "Bearer [REDACTED]")
    .replace(/(Server|Data Source)=[^;]+/gi, "$1=[REDACTED]")
    .replace(/User Id=[^;]+/gi, "User Id=[REDACTED]")
    .replace(/(Initial Catalog|Database)=[^;]+/gi, "$1=[REDACTED]")
    .replace(/(?:postgres(?:ql)?:\/\/[^:]+:)[^@]+(@)/gi, "postgres://[REDACTED]:[REDACTED]$1")
    .slice(0, 500);
}
