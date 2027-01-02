# Project memory

## Product intent & audience

- Full-featured production social/community app "BLOODLINE" (mybloodline.app) built with Vite + React.
- Feature set: feed, chat (renamed from "Messaging" app-wide) with audio/video calls, events, groups, voice rooms, creator economy tools, leaderboards, AI studio, admin area, notification bell, stories, video posting.
- Auth via sign-in flow backed by an external managed database (Supabase-style).
- Friend system modeled on Snapchat's "Add Friends": search reveals people only after clicking the search button, with an "Add Friend" button per result.
- Stories: owners can delete their own public or friends-only stories.
- Camera opens in a phone-style portrait layout with photo capture, video recording, gallery upload, and publishing options.

## Brand personality & voice

- Royal, premium "gold/dark royal" theme app-wide.

## Visual design & UX direction

- Dark background with gold accents; lucide-react icons throughout.
- One responsive notification bell shared across desktop/mobile rather than duplicating per breakpoint.
- Subtle secondary auth actions (e.g., small "Forgot password?" link beside the password field).

## Decisions, constraints & rationale

- Friend requests are handled only in Notifications (accept/decline there); Friends page no longer shows incoming or outgoing pending requests.
- Chat has a single inbox-level realtime listener so new messages reorder chats and appear in open conversations instantly; realtime subscriptions must use unique channel names to avoid collisions.
- Calls: realtime call signals (offer/answer/ICE candidates) with incoming-call prompt (Answer/Decline); only after friend request accepted; both users must grant mic/camera permissions.
- Video media stored in a private `posts` bucket with owner-folder security rules; posts carry a video type; captions must not be sent as null to a required field.
- Feed queries must not exclude posts with zero likes (left-join pattern).
- Pending friend requests: sender can message but not call; pending messages hidden on receiver's side until accepted.
- Friend-request notifications go to the recipient's own end.
- Supabase relation queries return related profiles as arrays; normalize rows before rendering.
- `typecheck` script exists; typecheck + production build are part of verification before declaring fixes done.
- App branding: tab title/meta, share previews, PWA identity set to mybloodline.app; custom domain requires connecting under Project Settings → Domains & Hosting (paid plan).
- Reset email template lives in the database Auth → Email templates editor; custom sender requires claiming the DB into the user's Supabase account + verified domain/custom SMTP (e.g., Resend).
- Managed DB can cold-start after inactivity — treat "Failed to fetch" on sign-in as transient, not a bug.
- Forgot-password flow: sign-in link → email step → "Create a new password" screen with match validation → confirmation → sign-in. Reset links bypass the welcome gate; recovery links are single-use; email service has a low hourly send limit.
- Fixed 400 on message send: streak SQL function ambiguity; resolved via explicit names/table qualification.
- Stack constraint (per `.bolt/prompt`): JSX + Tailwind, React hooks, lucide-react icons only; no extra UI/theme/icon packages unless required.
- Credentials must live in secure storage/env — never hardcoded. No two-account live call test possible here; end-to-end call testing remains user-side.

## Open questions & assumptions

- Whether the user will brand the reset email template text (paste-ready wording was offered).
- Whether the user will claim the DB and set up custom SMTP/sender — otherwise emails come from the default sender.
- Custom domain connection on a paid plan not yet confirmed.
- Password policy beyond match validation is undefined.
- Call UX expectations (ringing, quality, reconnection) not yet specified; two-account call testing pending user verification.
- Video upload size/duration limits and transcoding strategy not yet defined.
- Camera capture publication targets (story vs feed) and any review flow for camera-posted content not yet specified.