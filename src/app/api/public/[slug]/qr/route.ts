import { NextRequest, NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { events } from "@/db/schema";
import { getAppUrl } from "@/lib/auth";
import { generateQrPngBuffer, generateQrSvg } from "@/lib/qr";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const db = await getDb();

  const [event] = await db
    .select({ id: events.id, slug: events.slug })
    .from(events)
    .where(eq(events.slug, slug))
    .limit(1);

  if (!event) {
    return NextResponse.json({ error: "Event not found." }, { status: 404 });
  }

  const url = `${getAppUrl(req)}/e/${event.slug}`;
  const format = req.nextUrl.searchParams.get("format")?.toLowerCase() || "svg";

  if (format === "png") {
    const buffer = await generateQrPngBuffer(url);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "public, max-age=300",
      },
    });
  }

  const svg = await generateQrSvg(url);
  return new NextResponse(svg, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
