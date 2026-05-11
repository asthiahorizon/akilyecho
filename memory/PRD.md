# Akily Echo - PRD

## Original problem statement
SaaS "Akily Echo" — créer des expériences audio immersives géolocalisées (tourisme, musées outdoor, balades). Google Maps + zones GPS + audios + QR + freemium (Free/Pro 19 CHF) + i18n (FR, EN, DE, IT, ES).

## Architecture
- **Frontend**: React (CRA), Tailwind, Shadcn UI, Framer Motion, qrcode.react
- **Backend**: FastAPI — endpoint TTS Supabase-aware
- **DB/Storage/Auth**: Supabase (direct frontend + service-role backend)
- **Map**: Google Maps JS API
- **AI**: OpenAI TTS `tts-1-hd` via Emergent Universal Key (4 voix)
- **Brand**: Akily Echo · Akily Suite · thème indigo/violet

## Latest session (Feb 2026)
- **Ambiance presets** (4 modèles audio embarqués) : Nature 🌿, Village 🏘️, Aventure 🗺️, Contemplatif 🧘 — sélection en un clic ou upload personnalisé. URLs CDN Emergent. (Cinematic non fourni — peut être ajouté via upload custom)
- **Slug retiré** de la liste projets (list + grid) et du modal de suppression — il reste visible dans l'éditeur header et les settings
- **Champ texte dédié IA** dans le panneau Point : textarea éditable (4000 char max, compteur live), bouton "Utiliser la description du point" pour pré-remplir, voix au choix (Nova/Shimmer/Onyx/Fable) — fini de prendre le nom par erreur

## Sessions précédentes
- Direct-to-Supabase architecture (Auth, DB, Storage)
- Google Maps editor (drag markers, radius zones, click-to-play popup avec image)
- Rebranding complet "Auralia" → "Akily Echo" (5 langs + watermark + QR logo + localStorage)
- Dashboard modernisé (glass cards, glow ambient)
- Delete confirmation modals branded (projects + points)
- "Titre" → "Nom" dans Studio (5 langs)
- QR avec logo Akily Echo + download PNG **et** SVG
- Image par point (globale, multilang-agnostique) — bulle popup + player visiteur
- OpenAI TTS Pro plan via backend FastAPI sécurisé (Supabase JWT validation)
- Page Analytics `/analytics` (vues, écoutes, engagement, table par projet)
- Tracking events visiteur (view + listen)

## DB migration required
- `/app/supabase_schema.sql` (full schema)
- `/app/supabase_migration_v2.sql` (idempotent — adds `image_url` + `project_events`)

## Backend
- POST `/api/tts/generate` (Bearer Supabase token) — premium-only, generates mp3, uploads to Supabase Storage
- Health: GET `/api/`

## Pending user verification
- Exécuter `supabase_migration_v2.sql` dans Supabase SQL editor
- (Optionnel) Désactiver "Confirm email" dans Supabase Auth pour tests fluides
- Vérifier via `guillaume.david@icloud.com` (compte premium auto)

## Backlog
- **P1** Stripe checkout 19 CHF/mois (Free → Pro upgrade)
- **P1** Ambiance "Cinematic" — user didn't upload, missing from presets
- **P2** AI texte (descriptions GPT auto-générées)
- **P2** Analytics avancées (courbe 30j, heatmap géo, sources)
- **P3** Nettoyage backend FastAPI (anciens endpoints Mongo obsolètes mais inoffensifs)

## Mocked / partial
- Stripe checkout (UI mentionne le tarif mais pas de paiement)
