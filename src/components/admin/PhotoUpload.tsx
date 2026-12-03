"use client";

/**
 * Choix d'une photo : l'image est redimensionnée et compressée DANS le navigateur
 * (JPEG, 720 px max, ~100 Ko) puis envoyée avec le formulaire (champ caché `imageData`).
 * Pas de service de stockage externe nécessaire.
 */
import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";

const TAILLE_MAX_DATA = 380_000;

export function PhotoUpload({
  actuelle,
  etiquette = "Photo",
  tailleMax = 720,
}: {
  actuelle: string | null;
  etiquette?: string;
  tailleMax?: number;
}) {
  const [apercu, setApercu] = useState<string | null>(actuelle);
  const [donnee, setDonnee] = useState("");
  const [retirer, setRetirer] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const entree = useRef<HTMLInputElement>(null);

  async function choisir(e: ChangeEvent<HTMLInputElement>) {
    const fichier = e.target.files?.[0];
    if (!fichier) return;
    setErreur(null);
    if (!fichier.type.startsWith("image/")) {
      setErreur("Choisissez une image (JPEG, PNG ou WebP).");
      return;
    }
    try {
      const bitmap = await createImageBitmap(fichier);
      const echelle = Math.min(1, tailleMax / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * echelle));
      canvas.height = Math.max(1, Math.round(bitmap.height * echelle));
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas indisponible");
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      let qualite = 0.82;
      let data = canvas.toDataURL("image/jpeg", qualite);
      while (data.length > TAILLE_MAX_DATA && qualite > 0.4) {
        qualite -= 0.1;
        data = canvas.toDataURL("image/jpeg", qualite);
      }
      if (data.length > TAILLE_MAX_DATA) throw new Error("image trop lourde");
      setDonnee(data);
      setApercu(data);
      setRetirer(false);
    } catch {
      setErreur("Impossible de lire cette image. Essayez une autre photo.");
    }
  }

  function retirerPhoto() {
    setApercu(null);
    setDonnee("");
    setRetirer(true);
    if (entree.current) entree.current.value = "";
  }

  return (
    <div>
      <span className="etiquette">{etiquette}</span>
      <div className="flex flex-wrap items-center gap-3">
        <div className="grid h-20 w-24 shrink-0 place-items-center overflow-hidden rounded-xl bg-beige text-encre-doux">
          {apercu ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={apercu} alt="Aperçu de la photo" className="h-full w-full object-cover" />
          ) : (
            <ImagePlus size={26} aria-hidden />
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-doux btn-petit" onClick={() => entree.current?.click()}>
            <ImagePlus size={16} aria-hidden /> {apercu ? "Changer la photo" : "Ajouter une photo"}
          </button>
          {apercu && (
            <button type="button" className="btn btn-fantome btn-petit text-rouge" onClick={retirerPhoto}>
              <Trash2 size={16} aria-hidden /> Retirer
            </button>
          )}
        </div>
      </div>
      <input ref={entree} type="file" accept="image/*" className="sr-only" onChange={choisir} aria-label={etiquette} />
      <input type="hidden" name="imageData" value={donnee} />
      <input type="hidden" name="retirerImage" value={retirer ? "1" : ""} />
      {erreur && (
        <p className="mt-2 text-sm font-semibold text-rouge" role="alert">
          {erreur}
        </p>
      )}
    </div>
  );
}
