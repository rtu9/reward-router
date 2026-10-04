import { getPrincipal } from "@/lib/auth";
import { createTrackedDestination } from "@/lib/click-service";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { createStoreRepository } from "@/lib/repository";
import { assertSameOrigin, isSameOriginError } from "@/lib/request-security";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const { slug } = await context.params;
    const principal = await getPrincipal();
    if (!principal) {
      const signInURL = new URL("/sign-in", request.url);
      signInURL.searchParams.set("callbackURL", `/api/go/${encodeURIComponent(slug)}`);
      return Response.redirect(signInURL, 302);
    }
    assertSameOrigin(request);
    const store = await createStoreRepository().getStoreBySlug(slug);
    if (!store) return Response.json({ error: "STORE_NOT_FOUND" }, { status: 404 });
    const tracked = await createTrackedDestination(principal, store);
    return Response.redirect(tracked.destination, 302);
  } catch (error) {
    return Response.json(
      { error: sanitizeErrorMessage(error, "ACTIVATION_FAILED") },
      { status: isSameOriginError(error) ? 403 : 503 },
    );
  }
}
