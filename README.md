# Nima Délices - commande par QR code

Application de commande par QR code pour le restaurant **Nima Délices** (Djougou, quartier Zongo).
Le client scanne le QR de sa table, voit le menu et commande. La cuisine reçoit la commande avec le numéro de table.
Espaces : client, cuisine, serveur, patron. Commande à emporter via un QR dédié.

Développé par DineTech. Next.js 16, PostgreSQL (Neon), Drizzle, Tailwind.

## Mise en route locale

```bash
npm install
cp .env.example .env     # puis remplir DATABASE_URL et SESSION_SECRET
npm run db:migrate       # crée les tables
npm run db:seed          # crée Nima Délices, 5 tables, menu, compte patron
npm run dev
```

Le seed affiche le mot de passe du patron une seule fois (ou utilise `SEED_PATRON_PASSWORD`).
Si le restaurant existe déjà, le seed ne modifie rien.

## Variables d'environnement (Vercel > Settings > Environment Variables)

| Variable | Rôle |
| --- | --- |
| `DATABASE_URL` | Lien de connexion Neon (avec `?sslmode=require`) |
| `SESSION_SECRET` | Clé des sessions, 32 caractères minimum (`openssl rand -base64 48`) |
| `NEXT_PUBLIC_APP_URL` | Adresse publique du site (pour les QR codes) |
| `PAYMENT_PROVIDER` | `simule` (tests) ou `fedapay` (paiement réel) |

## Avant l'ouverture

1. Espace patron > **Menu** : corriger les prix (ceux du seed sont provisoires), ajouter descriptions et photos.
2. Espace patron > **Paramètres** : vérifier nom, adresse, téléphone ; créer les codes **cuisine** et **serveur**.
3. Espace patron > **QR codes** : imprimer les 5 QR de tables (et le QR commande à emporter).
4. Paiement Mobile Money : désactivé par défaut. Activer seulement après configuration de FedaPay
   (`PAYMENT_PROVIDER=fedapay` + clés FedaPay + webhook `/api/paiement/webhook/fedapay`).

## Scripts

`npm run dev` | `npm run build` | `npm run test` | `npm run typecheck` | `npm run lint`
`npm run db:generate` | `npm run db:migrate` | `npm run db:seed`
