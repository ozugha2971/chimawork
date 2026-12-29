# Project memory

## Product intent & audience

- Full-featured production social/community app "BLOODLINE" (mybloodline.app) built with Vite + React.
- Feature set: feed, direct messaging with audio/video calls, events, groups, voice rooms, creator economy tools, leaderboards, AI studio, admin area, notification bell.
- Auth via sign-in flow backed by an external managed database (Supabase-style).
- Friend system modeled on Snapchat's "Add Friends": search reveals available people only when the user clicks the search button (no auto-popup), with an "Add Friend" button per result.

## Brand personality & voice

- Royal, premium "gold/dark royal" theme app-wide.

## Visual design & UX direction

- Dark background with gold accents; lucide-react icons throughout.
- One responsive notification bell shared across desktop/mobile rather than duplicating per breakpoint.
- Subtle secondary auth actions (e.g., small "Forgot password?" link beside the password field).

## Decisions, constraints & rationale

- Friend requests: sender can message a pending (unaccepted) recipient, but cannot call; pending messages are hidden on the receiver's side until the request is accepted. After acceptance, both parties can chat and do audio + video calls (both call buttons functional).
- Friend-request notifications go to the recipient's own end, where they can accept or decline.
- Realtime subscriptions must use unique channel names; rendering the same component (notification bell) twice with one channel name crashes — fixed by keeping a single responsive bell.
- Supabase relation queries return related profiles as arrays; normalize rows before rendering (fixed type/shape errors in message/profile handling).
- Added required `typecheck` script; typecheck + build are part of verification before declaring fixes done.
- App branding: tab title/meta, share previews, PWA identity set to mybloodline.app; custom domain requires connecting under Project Settings → Domains & Hosting (paid plan).
- Reset email template lives in the database Auth → Email templates editor; custom sender requires claiming the DB into the user's Supabase account + verified domain/custom SMTP (e.g., Resend).
- Managed DB can cold-start after inactivity — treat "Failed to fetch" on sign-in as transient, not a bug.
- Forgot-password flow: sign-in link → email step → "Create a new password" screen with match validation → confirmation → sign-in. Reset links bypass the "Enter BLOODLINE" welcome gate; auth gate in App.tsx keeps recovery users out until reset completes. Recovery links are single-use; email service has a low hourly send limit.
- Fixed a 400 error on every message send: streak SQL function used `current_streak` ambiguously as both variable and column; resolved via explicit names/table qualification.
- Stack constraint (per `.bolt/prompt`): JSX + Tailwind, React hooks, lucide-react icons only; no extra UI/theme/icon packages unless required.
- Credentials must live in secure storage/env — never hardcoded.

## Open questions & assumptions

- Whether the user will brand the reset email template text (paste-ready wording was offered).
- Whether the user will claim the DB and set up custom SMTP/sender — otherwise emails come from the default sender.
- Custom domain connection on a paid plan not yet confirmed.
- Password policy (length/complexity) beyond match validation is undefined.
- Exact call UI/quality expectations (e.g., WebRTC signaling details, ringing UX) not yet specified beyond "buttons must work."