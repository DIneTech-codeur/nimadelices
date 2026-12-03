/** Erreur portant un code HTTP, renvoyée telle quelle par les routes API. */
export class ErreurHttp extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ErreurHttp";
  }
}

/** Transforme une erreur quelconque en réponse JSON lisible (message en français). */
export function reponseErreur(erreur: unknown): Response {
  if (erreur instanceof ErreurHttp) {
    return Response.json({ ok: false, message: erreur.message }, { status: erreur.status });
  }
  console.error(erreur);
  return Response.json(
    { ok: false, message: "Une erreur est survenue. Réessayez dans un instant." },
    { status: 500 },
  );
}
