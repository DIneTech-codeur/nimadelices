/** GET /api/admin/qr/[tableId]?download=1 - QR code PNG d'une table (patron connecté). */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { tables } from "@/db/schema";
import { accesAdmin } from "@/lib/auth/acces";
import { qrPng } from "@/lib/qr";
import { getBaseUrl, urlTable } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET(requete: Request, { params }: { params: Promise<{ tableId: string }> }) {
  const acces = await accesAdmin();
  if (!acces) return new Response("Non autorisé", { status: 401 });

  const id = Number((await params).tableId);
  const [table] = await db
    .select()
    .from(tables)
    .where(and(eq(tables.id, Number.isInteger(id) ? id : -1), eq(tables.restaurantId, acces.restaurant.id)))
    .limit(1);
  if (!table) return new Response("Table introuvable", { status: 404 });

  const png = await qrPng(urlTable(await getBaseUrl(), acces.restaurant.slug, table.numero));
  const telecharger = new URL(requete.url).searchParams.get("download") === "1";
  const nomFichier = `qr-${acces.restaurant.slug}-table-${table.numero}.png`;

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=300",
      ...(telecharger ? { "Content-Disposition": `attachment; filename="${nomFichier}"` } : {}),
    },
  });
}
