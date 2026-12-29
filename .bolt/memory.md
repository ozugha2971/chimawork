# Project memory

## Product intent & audience

- Full-featured production social/community app built with Vite + React.
- Feature set: feed, direct messaging with voice/video calls, events, groups, voice rooms, creator economy tools, leaderboards, AI studio, admin area, notification bell.
- Auth via a sign-in flow backed by an external managed database (Supabase-style).

## Brand personality & voice

- Royal, premium "gold/dark royal" theme app-wide; brand name BLOODLINE at mybloodline.app.

## Visual design & UX direction

- Dark background with gold accent styling; lucide-react icons throughout.
- One responsive notification bell shared across desktop/mobile rather than duplicating per breakpoint.
- Subtle secondary auth actions (e.g., small "Forgot password?" link beside the password field, not a large button).

## Decisions, constraints & rationale

- Realtime subscriptions must use unique channel names; rendering the same component (notification bell) twice with one channel name crashes the app — fixed by keeping a single responsive bell.
- Supabase relation queries return related profiles as arrays; rows must be normalized before rendering (was causing type/shape errors in message/profile handling).
- Added a required `typecheck` script (was missing); typecheck + build are part of verification before declaring fixes done.
- App branding set to mybloodline.app: tab title/meta, share previews, PWA identity. Custom domain requires connecting under Project Settings → Domains & Hosting (paid plan).
- Reset email template lives in the database Auth → Email templates editor; custom sender requires claiming the DB into the user's Supabase account + verified domain/custom SMTP (e.g., Resend).
- Managed DB can cold-start after inactivity — treat "Failed to fetch" on sign-in as transient, not a bug.
- Forgot-password flow: sign-in link → email step → "Create a new password" screen with match validation → confirmation → sign-in. Reset links bypass the "Enter BLOODLINE" welcome gate; auth gate in App.tsx keeps recovery users out until reset completes. Recovery links are single-use; email service has a low hourly send limit.
- Stack constraint (per `.bolt/prompt`): JSX + Tailwind, React hooks, lucide-react icons only; no extra UI/theme/icon packages unless required.
- Any credentials must live in secure storage/env — never hardcoded.

## Open questions & assumptions

- Whether the user will brand the reset email template text (paste-ready wording was offered).
- Whether the user will claim the DB and set up custom SMTP/sender — otherwise emails come from the default sender.
- Custom domain connection on a paid plan not yet confirmed.
- Password policy (length/complexity) beyond match validation is undefined.