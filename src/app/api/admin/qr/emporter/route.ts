/** GET /api/admin/qr/emporter?download=1 - QR « commande à distance » du restaurant (patron connecté). */
import { accesAdmin } from "@/lib/auth/acces";
import { qrPng } from "@/lib/qr";
import { getBaseUrl, urlEmporter } from "@/lib/url";

export const dynamic = "force-dynamic";

export async function GET(requete: Request) {
  const acces = await accesAdmin();
  if (!acces) return new Response("Non autorisé", { status: 401 });

  const png = await qrPng(urlEmporter(await getBaseUrl(), acces.restaurant.slug));
  const telecharger = new URL(requete.url).searchParams.get("download") === "1";
  const nomFichier = `qr-${acces.restaurant.slug}-commande-distance.png`;

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "private, max-age=300",
      ...(telecharger ? { "Content-Disposition": `attachment; filename="${nomFichier}"` } : {}),
    },
  });
}
