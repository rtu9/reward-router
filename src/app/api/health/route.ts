export async function GET() {
  return Response.json({ ok: true, service: "reward-router" }, { headers: { "cache-control": "no-store" } });
}
