# Akily Echo - PRD

## Original problem statement
Créer une application SaaS moderne appelée "Akily Echo" (initialement "Auralia") permettant de créer des expériences audio immersives géolocalisées dans des lieux réels (tourisme, musées outdoor, balades, etc.). Carte Google Maps + zones GPS + audios + QR + freemium (Free vs Pro 19 CHF) + i18n (FR, EN, DE, IT, ES).

## Architecture
- **Frontend**: React (CRA), TailwindCSS, Shadcn UI, Framer Motion, qrcode.react
- **Backend/DB**: Supabase direct (Auth + Postgres + Storage) — no FastAPI
- **Map**: Google Maps JS API
- **Brand**: Akily Echo (part of Akily Suite). Indigo/violet SaaS Pro aesthetic.

## File tree
- /app/frontend/src/pages/{Landing,Login,Register,ForgotPassword,ResetPassword,Dashboard,ProjectEditor,VisitorExperience}.js
- /app/frontend/src/components/{Logo,NavBar,QRCode}.js
- /app/frontend/src/lib/{supabase,db,api,i18n,languages,utils}.js
- /app/supabase_schema.sql (DB init script — must be executed in Supabase console)

## Completed (Feb 2026 fork session)
- [DONE] Final rebranding: all "Auralia" references → "Akily Echo" (i18n 5 langs, watermark, QRCode, localStorage key).
- [DONE] Dashboard modernization: floating glass stat cards, ambient indigo/violet glow, pill search bar, lighter list view, hover-lift grid cards, modern empty state, refreshed Modal.
- [DONE] Delete confirmation as branded modal (replaces window.confirm) for projects (Dashboard) and points (ProjectEditor).
- [DONE] Slug now visible: ProjectEditor header (clickable copy `/e/slug`), Dashboard list/grid rows (mono small text), SettingsModal (full URL with copy button).
- [DONE] Renamed "Titre" → "Nom" in editor labels and placeholders, in all 5 languages (FR Nom, EN Name, DE Name, IT Nome, ES Nombre).
- [DONE] Fixed QR logo data-URI double-encoding bug — Akily Echo logo (indigo/violet echo waves) now renders correctly in QR center.

## Completed (previous sessions)
- Direct-to-Supabase migration (Auth, DB, Storage)
- Google Maps editor with marker drag, radius zones, click-to-play popup
- i18n FR/EN/DE/IT/ES via React context + localStorage
- 2-tier plan logic (Free: 1 project / 5 points / 1 lang / no cover; Pro: 5 / ∞ / ∞ / cover)
- QR code generation + canvas download with embedded logo
- Audio ducking (ambient mutes when point audio plays)
- Indigo/violet color theme applied to CSS variables and components

## Backlog (P1 → P3)
- **P1** AI generation for Pro plan (text + audio) — provider not chosen yet
- **P1** Stripe checkout for 19 CHF/month Pro upgrade
- **P2** Visitor analytics dashboard (QR scans, points listened)
- **P3** Remove obsolete `/app/backend/` FastAPI

## Pending user verification
- Execute `/app/supabase_schema.sql` in Supabase SQL editor (required for tables + RLS)
- Optionally disable "Confirm email" in Supabase Auth Dashboard (currently new accounts must verify by email — blocks automated testing)

## Mocked / partial
- Stripe checkout button (UI only — no real payment)
- AI feature claims in Pro plan pricing copy (not yet wired to any LLM/TTS)
