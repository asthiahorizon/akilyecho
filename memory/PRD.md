# Akily Echo - PRD

## Original problem statement
SaaS "Akily Echo" — créer des expériences audio immersives géolocalisées (tourisme, musées outdoor, balades). Google Maps + zones GPS + audios + QR + freemium (Free/Pro 19 CHF/30 jours) + i18n (FR, EN, DE, IT, ES).

## Architecture
- **Frontend**: React (CRA), Tailwind, Shadcn UI, Framer Motion, qrcode.react
- **Backend**: FastAPI — TTS + Stripe checkout (Supabase-aware via JWT)
- **DB/Storage/Auth**: Supabase (direct frontend + service-role backend)
- **Payments**: Stripe Checkout one-shot (emergentintegrations) — 19 CHF débloque Pro pour 30 jours
- **Map**: Google Maps JS API
- **AI**: OpenAI TTS `tts-1-hd` via Emergent Universal Key (4 voix)

## Latest session (Feb 2026)
- **💳 Stripe checkout intégré** :
  - Endpoint backend `POST /api/payments/checkout` (Bearer Supabase token) → crée session Stripe + log MongoDB
  - Endpoint `GET /api/payments/status/{session_id}` idempotent → vérifie paiement + upgrade `profiles.plan = 'premium'` via Supabase service-role
  - Webhook `POST /api/webhook/stripe` → traite événements Stripe (paiement asynchrone)
  - Catalog prix server-side authoritative (`PRICING_PACKAGES`) — frontend ne peut pas changer le montant
  - **Frontend** : Pro CTA landing → checkout · banner upgrade dashboard pour les Free users · poll auto retour de Stripe avec UI "Confirmation du paiement…"
  - i18n FR/EN/DE/IT/ES pour tous les messages checkout (success/cancel/pending/verifying)

## Sessions précédentes (cumul)
- Direct-to-Supabase + Google Maps editor (drag, radius, popups)
- Rebranding complet "Auralia" → "Akily Echo" (5 langs)
- Dashboard moderne (glass cards, glow ambient)
- Delete confirmation modals
- "Titre" → "Nom" Studio (5 langs)
- QR Akily Echo logo + download PNG **et** SVG
- Image par point + player visiteur
- OpenAI TTS Pro avec textarea dédié 4000 char + 4 voix
- Page Analytics `/analytics`
- Tracking visiteur view/listen
- 4 ambiances pré-faites (Nature, Village, Aventure, Contemplatif) avec icônes monochromes lucide
- Émojis voix IA remplacés par icônes lucide monochromes

## DB migration to run
- `/app/supabase_schema.sql` (full schema)
- `/app/supabase_migration_v2.sql` (image_url + project_events)

## Pending user verification
- Run `supabase_migration_v2.sql` dans Supabase
- Tester le flux Stripe avec carte test `4242 4242 4242 4242` (test mode actif)
- (Optionnel) Désactiver "Confirm email" dans Supabase Auth

## Backlog
- **P1** Customer Portal Stripe (pour annuler / gérer abonnement)
- **P1** 5e preset "Cinematic" (audio en attente côté user)
- **P2** Auto-renouvellement du Pro après 30 jours (cron Supabase ou trigger sur paiement)
- **P2** AI texte (descriptions GPT par point)
- **P2** Analytics avancées (courbe 30j, heatmap)
- **P3** Nettoyage backend FastAPI anciens endpoints Mongo

## Mocked / partial
- Stripe en **mode test** (sk_test_emergent) — pour passer en live, remplacer la clé dans `backend/.env`
- Le webhook Stripe nécessite que tu configures dans le dashboard Stripe l'URL `{backend}/api/webhook/stripe` avec le secret correspondant (non obligatoire en test, le polling status fait le job)
