# Project memory

## Product intent & audience

- Full-featured production social/community app built with Vite + React.
- Feature set includes: feed, direct messaging with voice/video calls, events, groups, voice rooms, creator economy tools, leaderboards, AI studio, and an admin area.
- Users authenticate via a sign-in flow backed by an external managed database.

## Brand personality & voice

- Royal, premium feel — "gold/dark royal" theme is the established look across the app.
- Brand name BLOODLINE; official web address is mybloodline.app (user's own branding).

## Visual design & UX direction

- Dark background palette with gold accent styling applied app-wide.
- Uses lucide-react for icons; stick to styling options the avatar component actually supports (a prior unsupported-option issue on the call screen avatar was fixed this way).
- Secondary auth actions should be subtle: the "Forgot password?" link is intentionally small and placed beside the password field on the sign-in card, not a large button.

## Decisions, constraints & rationale

- App-side branding updated to mybloodline.app: browser tab title/meta, share/social preview cards, and PWA/home-screen identity.
- Reset email branding lives outside app code (sent by the managed database service): template text can be edited in the database Auth → Email templates → Reset password editor; custom sender requires claiming the database into the user's own Supabase account, then verifying the domain with an email service (e.g. Resend SMTP) and setting custom SMTP in Supabase.
- Using mybloodline.app as the live web address requires connecting it under Project Settings → Domains & Hosting (custom domains need a paid plan).
- Managed database can sleep after inactivity, causing "Failed to fetch" errors on sign-in; treat transient connection failures as cold-start issues, not bugs.
- Stack constraint (per `.bolt/prompt`): JSX + Tailwind, React hooks, lucide-react only for icons; avoid adding UI/theme/icon packages unless required.
- Forgot-password flow implemented: small link on sign-in card → email step sends reset link → emailed link opens a "Create a new password" screen (with match validation) → confirmation, then normal sign-in.
- Reset links now bypass the "Enter BLOODLINE" welcome gate entirely: arriving via a reset link skips straight to the new-password screen, so users can change the password immediately (this was a bug — the welcome screen blocked the reset flow). Normal visits still see the welcome screen.
- While on the new-password screen from a recovery link, the auth gate in App.tsx keeps the user out of the app until the reset completes and they sign in normally.
- Recovery links are single-use; the managed email service has a low hourly send limit, so reset emails may take a minute or two.
- Any auth credentials, if introduced, must live in secure storage/env — never hardcoded in memory or source.

## Open questions & assumptions

- Whether the user will edit the reset email template text to BLOODLINE-branded wording (offered; paste-ready text proposed).
- Whether the user will claim the database and set up custom SMTP/domain — unclaimed status means emails still come from the default sender.
- Custom domain hosting on a paid plan not yet confirmed as connected.
- Password policy rules (length/complexity) beyond entry-match validation are not yet defined.