import { Banknote, ChefHat, KeyRound, MessageCircle, Smartphone, Store, Utensils } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { PhotoUpload } from "@/components/admin/PhotoUpload";
import { Message } from "@/components/ui/Message";
import { exigerAdmin } from "@/lib/auth/acces";
import { urlImage } from "@/lib/images";
import { getReglages } from "@/lib/reglages";
import { getBaseUrl } from "@/lib/url";
import { changerCodeCuisine, changerCodeServeur, changerMotDePasse, majPaiements, majPresentation, majWhatsApp } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Paramètres" };

type Props = { searchParams: Promise<{ ok?: string; erreur?: string }> };

export default async function PageParametres({ searchParams }: Props) {
  const { ok, erreur } = await searchParams;
  const { restaurant } = await exigerAdmin();
  const [reglages, base] = await Promise.all([getReglages(restaurant.id), getBaseUrl()]);

  return (
    <>
      <Message ok={ok} erreur={erreur} />
      <h1 className="titre-page">Paramètres</h1>
      <p className="mb-5 text-encre-doux">Présentation, paiements, accès et contact DineTech.</p>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section icone={<Store size={20} />} titre="Présentation du restaurant" className="lg:col-span-2">
          <form action={majPresentation} className="grid gap-4 sm:grid-cols-2">
            <label>
              <span className="etiquette">Nom affiché aux clients</span>
              <input name="nom" required maxLength={80} defaultValue={restaurant.nom} className="champ" />
            </label>
            <label>
              <span className="etiquette">Devise</span>
              <input name="devise" required maxLength={8} defaultValue={restaurant.devise} className="champ" />
            </label>
            <label className="sm:col-span-2">
              <span className="etiquette">Slogan</span>
              <input name="slogan" maxLength={120} defaultValue={reglages.slogan ?? ""} className="champ" placeholder="Cuisine africaine et spécialités locales" />
            </label>
            <label className="sm:col-span-2">
              <span className="etiquette">Petite présentation (affichée sur le menu)</span>
              <textarea name="description" maxLength={400} rows={3} defaultValue={reglages.description ?? ""} className="champ py-3" />
            </label>
            <label>
              <span className="etiquette">Adresse</span>
              <input name="adresse" maxLength={160} defaultValue={reglages.adresse ?? ""} className="champ" />
            </label>
            <label>
              <span className="etiquette">Téléphone du restaurant</span>
              <input name="telephone" maxLength={30} defaultValue={reglages.telephone ?? ""} className="champ" />
            </label>
            <div className="sm:col-span-2">
              <PhotoUpload actuelle={urlImage("logo", restaurant.id, restaurant.logo)} etiquette="Logo du restaurant" tailleMax={400} />
            </div>
            <button type="submit" className="btn btn-primaire sm:col-span-2">
              Enregistrer la présentation
            </button>
          </form>
          <p className="mt-3 text-sm text-encre-doux">
            Adresse publique de votre menu : <b className="break-all">{base}/restaurant/{restaurant.slug}</b>
          </p>
        </Section>

        <Section icone={<Banknote size={20} />} titre="Moyens de paiement proposés">
          <form action={majPaiements} className="space-y-3">
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-beige-fonce p-3">
              <input type="checkbox" name="accepteCash" defaultChecked={reglages.accepteCash} className="h-5 w-5 accent-[#2a2521]" />
              <Banknote size={20} className="text-foret" aria-hidden />
              <span className="font-semibold">Espèces (payer au serveur)</span>
            </label>
            <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-beige-fonce p-3">
              <input type="checkbox" name="accepteMobileMoney" defaultChecked={reglages.accepteMobileMoney} className="h-5 w-5 accent-[#2a2521]" />
              <Smartphone size={20} className="text-terracotta" aria-hidden />
              <span className="font-semibold">Mobile Money</span>
            </label>
            <label className="block">
              <span className="etiquette">Numéro Mobile Money du restaurant (facultatif)</span>
              <input name="numeroMobileMoney" maxLength={30} defaultValue={restaurant.numeroMobileMoney ?? ""} className="champ" placeholder="+229 …" />
            </label>
            <button type="submit" className="btn btn-primaire w-full">
              Enregistrer
            </button>
            <p className="text-xs text-encre-doux">
              Garde Mobile Money désactivé tant que le paiement réel (FedaPay) n&apos;est pas configuré : le mode simulé ne débite aucun argent.
            </p>
          </form>
        </Section>

        <Section icone={<ChefHat size={20} />} titre="Accès cuisine">
          <p className="text-sm text-encre-doux">
            Sur la tablette de la cuisine, ouvrez <b className="break-all">{base}/cuisine</b> et entrez ce code.
          </p>
          <form action={changerCodeCuisine} className="mt-4 space-y-3">
            <label className="block">
              <span className="etiquette">Nouveau code (4 à 12 chiffres)</span>
              <input name="code" inputMode="numeric" pattern="\d{4,12}" minLength={4} maxLength={12} required className="champ text-center text-xl tracking-[0.4em]" placeholder="••••" />
            </label>
            <button type="submit" className="btn btn-primaire w-full">
              Changer le code cuisine
            </button>
          </form>
        </Section>

        <Section icone={<Utensils size={20} />} titre="Accès serveur de salle">
          <p className="text-sm text-encre-doux">
            Sur le téléphone ou la tablette du serveur, ouvrez <b className="break-all">{base}/serveur</b> et entrez ce code.
          </p>
          <form action={changerCodeServeur} className="mt-4 space-y-3">
            <label className="block">
              <span className="etiquette">Nouveau code (4 à 12 chiffres)</span>
              <input name="code" inputMode="numeric" pattern="\d{4,12}" minLength={4} maxLength={12} required className="champ text-center text-xl tracking-[0.4em]" placeholder="••••" />
            </label>
            <button type="submit" className="btn btn-primaire w-full">
              Changer le code serveur
            </button>
          </form>
        </Section>

        <Section icone={<KeyRound size={20} />} titre="Mon mot de passe">
          <form action={changerMotDePasse} className="space-y-3">
            <label className="block">
              <span className="etiquette">Mot de passe actuel</span>
              <input name="actuel" type="password" autoComplete="current-password" required className="champ" />
            </label>
            <label className="block">
              <span className="etiquette">Nouveau mot de passe (8 caractères minimum)</span>
              <input name="nouveau" type="password" autoComplete="new-password" minLength={8} required className="champ" />
            </label>
            <button type="submit" className="btn btn-primaire w-full">
              Modifier le mot de passe
            </button>
          </form>
        </Section>

        <Section icone={<MessageCircle size={20} />} titre="Contact DineTech (WhatsApp)">
          <p className="text-sm text-encre-doux">
            Numéro de l&apos;équipe DineTech, avec l&apos;indicatif du pays. Il alimente le bouton « Contacter DineTech sur
            WhatsApp » affiché en bas des pages publiques. Tant qu&apos;aucun numéro n&apos;est saisi, le bouton reste masqué.
          </p>
          <form action={majWhatsApp} className="mt-4 space-y-3">
            <label className="block">
              <span className="etiquette">Numéro WhatsApp</span>
              <input name="whatsapp" inputMode="tel" maxLength={30} defaultValue={reglages.whatsappDinetech ?? ""} className="champ" placeholder="+229 …" />
            </label>
            <button type="submit" className="btn btn-primaire w-full">
              Enregistrer le numéro
            </button>
            <p className="text-xs text-encre-doux">
              Variable d&apos;environnement alternative : <code>DINETECH_WHATSAPP</code>.
            </p>
          </form>
        </Section>
      </div>
    </>
  );
}

function Section({ icone, titre, children, className = "" }: { icone: ReactNode; titre: string; children: ReactNode; className?: string }) {
  return (
    <section className={`carte min-w-0 p-4 sm:p-5 ${className}`}>
      <h2 className="mb-4 flex items-center gap-2.5 text-lg font-semibold text-foret-fonce">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-foret-clair text-foret" aria-hidden>
          {icone}
        </span>
        {titre}
      </h2>
      {children}
    </section>
  );
}
