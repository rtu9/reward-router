function normalizeOrigin(value: string) {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

function allowedOrigins(request: Request) {
  const origins = new Set<string>([new URL(request.url).origin]);
  const configuredOrigin = process.env.APP_URL ? normalizeOrigin(process.env.APP_URL) : null;
  if (configuredOrigin) origins.add(configuredOrigin);
  return origins;
}

export function assertSameOrigin(request: Request) {
  const origins = allowedOrigins(request);
  const origin = request.headers.get("origin");
  if (origin !== null) {
    if (!origins.has(normalizeOrigin(origin) ?? "")) throw new Error("CSRF_ORIGIN_MISMATCH");
    return;
  }

  const referer = request.headers.get("referer");
  if (referer !== null) {
    if (!origins.has(normalizeOrigin(referer) ?? "")) throw new Error("CSRF_ORIGIN_MISMATCH");
    return;
  }

  throw new Error("CSRF_ORIGIN_MISSING");
}

export function isSameOriginError(error: unknown) {
  return (
    error instanceof Error && (error.message === "CSRF_ORIGIN_MISMATCH" || error.message === "CSRF_ORIGIN_MISSING")
  );
}
