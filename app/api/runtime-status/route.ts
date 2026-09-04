export async function GET() {
  return Response.json(
    { ok: false, error: "This legacy endpoint is not available." },
    { status: 404, headers: { "cache-control": "no-store" } },
  );
}
