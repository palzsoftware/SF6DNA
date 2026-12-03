import { adsTxtBody } from "@/lib/ads-config";

export const dynamic = "force-dynamic";

export function GET() {
  const body = adsTxtBody();
  // Not configured (the default) = no ads.txt published.
  if (!body) return new Response("Not found", { status: 404 });
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}
