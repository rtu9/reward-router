import { getPrincipal } from "@/lib/auth";
import { createTrackedDestination } from "@/lib/click-service";
import { createStoreRepository } from "@/lib/repository";

export async function GET(_request: Request, context: { params: Promise<{ slug: string }> }) {
  try {
    const principal = await getPrincipal();
    if (!principal) return Response.json({ error: "AUTHENTICATION_REQUIRED" }, { status: 401 });
    const { slug } = await context.params;
    const store = await createStoreRepository().getStoreBySlug(slug);
    if (!store) return Response.json({ error: "STORE_NOT_FOUND" }, { status: 404 });
    const tracked = await createTrackedDestination(principal.userId, store);
    return Response.redirect(tracked.destination, 302);
  } catch (error) {
    const message = error instanceof Error ? error.message : "ACTIVATION_FAILED";
    return Response.json({ error: message }, { status: 503 });
  }
}
