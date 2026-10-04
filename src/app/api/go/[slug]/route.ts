import { getPrincipal } from "@/lib/auth";
import { createTrackedDestination } from "@/lib/click-service";
import { sanitizeErrorMessage } from "@/lib/http-errors";
import { createStoreRepository } from "@/lib/repository";

export async function GET(request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    void request;
    const principal = await getPrincipal();
    if (!principal) return Response.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    const { slug } = await context.params;
    const store = await createStoreRepository().getStoreBySlug(slug);
    if (!store) return Response.json({ error: "STORE_NOT_FOUND" }, { status: 404 });
    const tracked = await createTrackedDestination(principal, store);
    return Response.redirect(tracked.destination, 302);
  } catch (error) {
    return Response.json({ error: sanitizeErrorMessage(error, "ACTIVATION_FAILED") }, { status: 503 });
  }
}
