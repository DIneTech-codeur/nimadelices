/**
 * Mélodie de fin de commande, PROPRE AU CLIENT.
 *
 * Le client peut être en train de faire autre chose (téléphone posé sur la table,
 * discussion, dehors pour une commande à distance) : la fin doit s'entendre.
 * C'est une petite mélodie montante de 5 notes, distincte :
 *  - du bip grave de la cuisine (2 notes courtes) ;
 *  - du bip aigu du serveur pour un cash (2 notes très aiguës) ;
 *  - du carillon du serveur pour un plat prêt (3 notes).
 *
 * `AudioContext` doit être créé / repris lors d'un geste de l'utilisateur
 * (obligatoire sur iPhone / Android) : d'où le bouton « Activer le son ».
 */

/** Notes (Hz) : do – mi – sol – do aigu – mi aigu, sur ~1,25 s. */
export const MELODIE_CLIENT = [523.25, 659.25, 783.99, 1046.5, 1318.5] as const;

function jouerNote(ctx: AudioContext, frequence: number, debut: number, duree: number, volume: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(frequence, debut);
  // Une petite harmonique donne un timbre de carillon plus propre qu'un sinus seul.
  const harmonique = ctx.createOscillator();
  const gainHarmonique = ctx.createGain();
  harmonique.type = "triangle";
  harmonique.frequency.setValueAtTime(frequence * 2, debut);
  gainHarmonique.gain.setValueAtTime(0.0001, debut);
  gainHarmonique.gain.exponentialRampToValueAtTime(volume * 0.18, debut + 0.02);
  gainHarmonique.gain.exponentialRampToValueAtTime(0.0001, debut + duree * 0.7);

  gain.gain.setValueAtTime(0.0001, debut);
  gain.gain.exponentialRampToValueAtTime(volume, debut + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);

  osc.connect(gain).connect(ctx.destination);
  harmonique.connect(gainHarmonique).connect(ctx.destination);
  osc.start(debut);
  harmonique.start(debut);
  osc.stop(debut + duree + 0.02);
  harmonique.stop(debut + duree + 0.02);
}

/** Joue la mélodie de fin sur un AudioContext déjà débloqué. */
export function jouerMelodieClient(ctx: AudioContext, appercu = false): void {
  const maintenant = ctx.currentTime;
  const notes = appercu ? MELODIE_CLIENT.slice(0, 3) : MELODIE_CLIENT;
  notes.forEach((frequence, i) => {
    jouerNote(ctx, frequence, maintenant + i * 0.19, appercu ? 0.28 : 0.55, appercu ? 0.13 : 0.22);
  });
}

/** Type minimal pour les navigateurs qui n'exposent pas AudioContext au typage. */
export type ContexteAudio = AudioContext;
