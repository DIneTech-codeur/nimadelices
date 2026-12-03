import { asc, eq } from "drizzle-orm";
import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { PhotoUpload } from "@/components/admin/PhotoUpload";
import { BoutonConfirmer } from "@/components/ui/BoutonConfirmer";
import { Message } from "@/components/ui/Message";
import { db } from "@/db";
import { categories, plats, type Categorie, type Plat } from "@/db/schema";
import { exigerAdmin } from "@/lib/auth/acces";
import { formatFCFA } from "@/lib/format";
import { urlImage } from "@/lib/images";
import {
  basculerDisponible,
  creerCategorie,
  creerPlat,
  deplacerCategorie,
  deplacerPlat,
  modifierPlat,
  renommerCategorie,
  supprimerCategorie,
  supprimerPlat,
} from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Menu" };

type Props = { searchParams: Promise<{ ok?: string; erreur?: string }> };

export default async function PageMenu({ searchParams }: Props) {
  const { ok, erreur } = await searchParams;
  const { restaurant } = await exigerAdmin();

  const [listeCategories, listePlats] = await Promise.all([
    db.select().from(categories).where(eq(categories.restaurantId, restaurant.id)).orderBy(asc(categories.ordre), asc(categories.id)),
    db.select().from(plats).where(eq(plats.restaurantId, restaurant.id)).orderBy(asc(plats.ordre), asc(plats.id)),
  ]);

  return (
    <>
      <Message ok={ok} erreur={erreur} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="titre-page">Menu</h1>
          <p className="text-encre-doux">
            {listePlats.length} produits · les modifications sont visibles immédiatement par les clients.
          </p>
        </div>
      </div>

      <form action={creerCategorie} className="carte mt-5 flex flex-col gap-2 p-4 sm:flex-row">
        <input name="nom" required maxLength={60} className="champ min-w-0 flex-1" placeholder="Nouvelle catégorie (ex : Desserts)" aria-label="Nom de la nouvelle catégorie" />
        <button type="submit" className="btn btn-primaire w-full sm:w-auto">
          <Plus size={18} aria-hidden /> Ajouter la catégorie
        </button>
      </form>

      {listeCategories.length === 0 && (
        <p className="carte mt-6 p-8 text-center text-encre-doux">Commencez par créer une catégorie, puis ajoutez vos produits.</p>
      )}

      <div className="mt-6 space-y-6">
        {listeCategories.map((categorie, index) => {
          const platsCategorie = listePlats.filter((p) => p.categoryId === categorie.id);
          return (
            <section key={categorie.id} className="carte overflow-hidden">
              <header className="flex flex-wrap items-center gap-2 border-b border-beige bg-beige/50 p-3">
                <form action={renommerCategorie} className="flex w-full min-w-0 flex-1 flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
                  <input type="hidden" name="id" value={categorie.id} />
                  <input name="nom" defaultValue={categorie.nom} required maxLength={60} className="champ min-w-[160px] flex-1 font-display text-lg font-semibold" aria-label="Nom de la catégorie" />
                  <button type="submit" className="btn btn-doux btn-petit shrink-0">
                    Renommer
                  </button>
                </form>
                <form action={deplacerCategorie} className="flex gap-1">
                  <input type="hidden" name="id" value={categorie.id} />
                  <button type="submit" name="direction" value="haut" disabled={index === 0} className="btn btn-doux btn-rond" aria-label="Monter la catégorie">
                    <ArrowUp size={16} aria-hidden />
                  </button>
                  <button type="submit" name="direction" value="bas" disabled={index === listeCategories.length - 1} className="btn btn-doux btn-rond" aria-label="Descendre la catégorie">
                    <ArrowDown size={16} aria-hidden />
                  </button>
                </form>
                <form action={supprimerCategorie}>
                  <input type="hidden" name="id" value={categorie.id} />
                  <BoutonConfirmer message={`Supprimer la catégorie « ${categorie.nom} » et ses ${platsCategorie.length} produit(s) ?`} className="btn btn-fantome btn-petit text-rouge">
                    <Trash2 size={15} aria-hidden /> Supprimer
                  </BoutonConfirmer>
                </form>
              </header>

              <ul className="divide-y divide-beige">
                {platsCategorie.length === 0 && <li className="p-4 text-sm text-encre-doux">Aucun produit dans cette catégorie.</li>}
                {platsCategorie.map((plat, j) => {
                  const photo = urlImage("plat", plat.id, plat.image);
                  return (
                    <li key={plat.id} className={`p-3 ${plat.disponible ? "" : "bg-rouge-clair/40"}`}>
                      <div className="flex items-start gap-3">
                        {photo ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={photo} alt="" className="h-14 w-16 shrink-0 rounded-xl object-cover sm:h-16 sm:w-20" loading="lazy" />
                        ) : (
                          <span className="grid h-14 w-16 shrink-0 place-items-center rounded-xl bg-beige text-2xl sm:h-16 sm:w-20 sm:text-3xl" aria-hidden>
                            {plat.emoji ?? "🍽️"}
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold">
                            {plat.nom} <span className="text-terracotta">· {formatFCFA(plat.prix, restaurant.devise)}</span>
                          </p>
                          {plat.description && <p className="text-sm text-encre-doux">{plat.description}</p>}
                          <div className="mt-2 flex flex-wrap items-center gap-2">
                            <form action={basculerDisponible}>
                              <input type="hidden" name="id" value={plat.id} />
                              <button type="submit" className={`btn btn-petit ${plat.disponible ? "bg-menthe-clair text-foret hover:brightness-95" : "bg-rouge-clair text-rouge hover:brightness-95"}`} title="Cliquer pour changer la disponibilité">
                                {plat.disponible ? <Eye size={15} aria-hidden /> : <EyeOff size={15} aria-hidden />}
                                {plat.disponible ? "Disponible" : "Indisponible"}
                              </button>
                            </form>
                            <form action={deplacerPlat} className="flex gap-1">
                              <input type="hidden" name="id" value={plat.id} />
                              <button type="submit" name="direction" value="haut" disabled={j === 0} className="btn btn-doux btn-rond !h-10 !w-10 !min-h-10" aria-label="Monter le produit">
                                <ArrowUp size={15} aria-hidden />
                              </button>
                              <button type="submit" name="direction" value="bas" disabled={j === platsCategorie.length - 1} className="btn btn-doux btn-rond !h-10 !w-10 !min-h-10" aria-label="Descendre le produit">
                                <ArrowDown size={15} aria-hidden />
                              </button>
                            </form>
                            <form action={supprimerPlat}>
                              <input type="hidden" name="id" value={plat.id} />
                              <BoutonConfirmer message={`Supprimer « ${plat.nom} » ?`} className="btn btn-fantome btn-petit text-rouge">
                                <Trash2 size={15} aria-hidden /> Supprimer
                              </BoutonConfirmer>
                            </form>
                          </div>
                        </div>
                      </div>
                      <details className="mt-2">
                        <summary className="btn btn-doux btn-petit inline-flex cursor-pointer list-none">
                          <Pencil size={15} aria-hidden /> Modifier
                        </summary>
                        <FormulairePlat categories={listeCategories} plat={plat} devise={restaurant.devise} />
                      </details>
                    </li>
                  );
                })}
              </ul>

              <details className="border-t border-beige p-3">
                <summary className="btn btn-secondaire btn-petit inline-flex cursor-pointer list-none">
                  <Plus size={15} aria-hidden /> Ajouter un produit dans « {categorie.nom} »
                </summary>
                <FormulairePlat categories={listeCategories} categorieId={categorie.id} devise={restaurant.devise} />
              </details>
            </section>
          );
        })}
      </div>
    </>
  );
}

/** Formulaire d'ajout ou de modification d'un produit (action serveur). */
function FormulairePlat({
  categories: liste,
  plat,
  categorieId,
  devise,
}: {
  categories: Categorie[];
  plat?: Plat;
  categorieId?: number;
  devise: string;
}) {
  return (
    <form action={plat ? modifierPlat : creerPlat} className="mt-3 grid gap-4 rounded-xl bg-beige/50 p-4 sm:grid-cols-2">
      {plat && <input type="hidden" name="id" value={plat.id} />}
      <label className="sm:col-span-2">
        <span className="etiquette">Nom du produit</span>
        <input name="nom" required maxLength={80} defaultValue={plat?.nom ?? ""} className="champ" />
      </label>
      <label className="sm:col-span-2">
        <span className="etiquette">Description courte</span>
        <input name="description" maxLength={160} defaultValue={plat?.description ?? ""} className="champ" />
      </label>
      <label>
        <span className="etiquette">Prix ({devise}, entier)</span>
        <input name="prix" type="number" min={0} step={1} required inputMode="numeric" defaultValue={plat?.prix ?? ""} className="champ" />
      </label>
      <label>
        <span className="etiquette">Catégorie</span>
        <select name="categoryId" defaultValue={plat?.categoryId ?? categorieId} className="champ" required>
          {liste.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="etiquette">Emoji (affiché s&apos;il n&apos;y a pas de photo)</span>
        <input name="emoji" maxLength={8} defaultValue={plat?.emoji ?? ""} className="champ" placeholder="🍗" />
      </label>
      <PhotoUpload actuelle={plat ? urlImage("plat", plat.id, plat.image) : null} etiquette="Photographie" />
      <button type="submit" className="btn btn-primaire sm:col-span-2">
        {plat ? "Enregistrer les modifications" : "Ajouter ce produit"}
      </button>
    </form>
  );
}
