# Journal des changements

## 1.0.0 - Nima Délices (03/12/2026)

Version livrable dérivée de la base DineTech v5, nettoyée de toute démonstration.

- Restaurant Nima Délices (5 tables, menu de départ, compte patron) via `npm run db:seed`
- Suppression du mode démo : page d'accueil de démonstration, identifiants affichés, bouton de réinitialisation,
  simulateur de commandes, barre de navigation démo, photos de menu de la démo
- Nouvelle page d'accueil Nima Délices, logo, icônes de l'application, couleurs de la marque
- Mobile Money désactivé par défaut (paiement réel à activer avec FedaPay)
- Next.js 16.4.6
- Les colonnes `est_demo` et `demo_active` restent en base (aucune migration nécessaire), elles ne sont plus utilisées
