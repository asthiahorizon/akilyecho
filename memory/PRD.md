# Akily Echo - PRD

## Original problem statement
Créer une application SaaS moderne appelée "Akily Echo" permettant de créer des expériences audio immersives géolocalisées (tourisme, musées outdoor, balades). Carte Google Maps + zones GPS + audios + QR + freemium (Free / Pro 19 CHF) + i18n (FR, EN, DE, IT, ES).

## Architecture
- **Frontend**: React (CRA), Tailwind, Shadcn UI, Framer Motion, qrcode.react
- **Backend**: FastAPI (réactivé) — endpoint TTS sécurisé Supabase-aware
- **DB/Storage/Auth**: Supabase (direct frontend + service-role backend)
- **Map**: Google Maps JS API
- **AI**: OpenAI TTS `tts-1-hd` via Emergent Universal LLM Key (4 voix : nova, shimmer, onyx, fable)
- **Brand**: Akily Echo (Akily Suite), thème indigo/violet

## Completed (Feb 2026 sessions)
- Rebranding "Auralia" → "Akily Echo" complet (5 langs, watermark, QR logo, localStorage)
- Dashboard modernisé (glass cards, glow, slug visible, modal delete)
- Slug visible (header éditeur, dashboard, settings)
- "Titre" → "Nom" dans Studio (5 langs)
- Logo dans QR fixed
- **NEW** Image par point (globale, langue-agnostique) — bulle + player visiteur
- **NEW** OpenAI TTS Pro plan : génération audio par point/langue, 4 voix, via Universal Key, backend FastAPI sécurisé
- **NEW** QR téléchargeable en SVG (vectoriel) en plus du PNG
- **NEW** Page Analytics (vues totales + écoutes totales + taux engagement + table par projet)
- **NEW** Tracking event sur view (page load) + listen (auto trigger ou tap)

## DB migration to run
`/app/supabase_migration_v2.sql` ajoute :
- `project_points.image_url`
- table `project_events` (avec RLS : insert anon, select owner)

## Backend
- POST `/api/tts/generate` (Bearer Supabase token) → valide JWT, vérifie plan=premium, génère mp3, upload Supabase Storage, retourne path
- Voix supportées : nova, shimmer, onyx, fable, alloy, ash, coral, echo, sage
- Modèle : `tts-1-hd` (par défaut) ou `tts-1`

## Pending user verification
- Exécuter `/app/supabase_migration_v2.sql` dans Supabase SQL editor
- Désactiver éventuellement "Confirm email" dans Supabase Auth pour faciliter les tests
- Vérifier visuellement avec `guillaume.david@icloud.com` (compte premium auto)

## Backlog (P1 → P3)
- **P1** Stripe checkout 19 CHF/mois pour passer en Pro
- **P2** AI texte (description) générée par GPT pour les points
- **P2** Analytics avancées (courbe 30 jours, sources, temps moyen)
- **P3** Nettoyage du backend FastAPI (les anciens endpoints Mongo sont obsolètes mais inoffensifs)

## Mocked / partial
- Stripe checkout (UI mentionne 19 CHF mais pas de paiement réel)
