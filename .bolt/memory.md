# Project memory

## Product intent & audience

- Full-featured production social/community app "BLOODLINE" (mybloodline.app) built with Vite + React.
- Feature set: feed, direct messaging with audio/video calls, events, groups, voice rooms, creator economy tools, leaderboards, AI studio, admin area, notification bell.
- Auth via sign-in flow backed by an external managed database (Supabase-style).
- Friend system modeled on Snapchat's "Add Friends": search reveals people only after clicking the search button (no auto-popup), with an "Add Friend" button per result.
- Video posting added: Create screen "Upload Video" with caption, playback controls in feed.

## Brand personality & voice

- Royal, premium "gold/dark royal" theme app-wide.

## Visual design & UX direction

- Dark background with gold accents; lucide-react icons throughout.
- One responsive notification bell shared across desktop/mobile rather than duplicating per breakpoint.
- Subtle secondary auth actions (e.g., small "Forgot password?" link beside the password field).

## Decisions, constraints & rationale

- Calls: realtime call signals (offer/answer/ICE candidates) with incoming-call prompt showing Answer/Decline; available only after friend request accepted; both users must grant mic/camera permissions.
- Video media stored in a private `posts` bucket with owner-folder security rules; posts carry a video type; captions must not be sent as null to a required field.
- Feed queries must not exclude posts with zero likes (left-join pattern).
- Friend requests: sender can message a pending (unaccepted) recipient, but cannot call; pending messages hidden on receiver's side until accepted; after acceptance both chat and audio/video calls work.
- Friend-request notifications go to the recipient's own end for accept/decline.
- Realtime subscriptions must use unique channel names; a single responsive notification bell avoids channel-name collision crashes.
- Supabase relation queries return related profiles as arrays; normalize rows before rendering.
- Added required `typecheck` script; typecheck + production build are part of verification before declaring fixes done.
- App branding: tab title/meta, share previews, PWA identity set to mybloodline.app; custom domain requires connecting under Project Settings → Domains & Hosting (paid plan).
- Reset email template lives in the database Auth → Email templates editor; custom sender requires claiming the DB into the user's Supabase account + verified domain/custom SMTP (e.g., Resend).
- Managed DB can cold-start after inactivity — treat "Failed to fetch" on sign-in as transient, not a bug.
- Forgot-password flow: sign-in link → email step → "Create a new password" screen with match validation → confirmation → sign-in. Reset links bypass the welcome gate; recovery links are single-use; email service has a low hourly send limit.
- Fixed 400 on every message send: streak SQL function ambiguity between variable and column name; resolved via explicit names/table qualification.
- Stack constraint (per `.bolt/prompt`): JSX + Tailwind, React hooks, lucide-react icons only; no extra UI/theme/icon packages unless required.
- Credentials must live in secure storage/env — never hardcoded. No two-account live call test possible in this environment; end-to-end call testing remains user-side.

## Open questions & assumptions

- Whether the user will brand the reset email template text (paste-ready wording was offered).
- Whether the user will claim the DB and set up custom SMTP/sender — otherwise emails come from the default sender.
- Custom domain connection on a paid plan not yet confirmed.
- Password policy (length/complexity) beyond match validation is undefined.
- Call UX expectations (ringing behavior, quality, reconnection) not yet specified beyond "buttons must work"; real two-account call testing pending user verification.
- Video upload size/duration limits and transcoding strategy not yet defined.