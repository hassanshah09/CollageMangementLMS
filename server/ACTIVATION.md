# Administrator activation

Use a separate staging Worker and a fresh SQLite Durable Object namespace for acceptance testing. Never attach the production namespace to a preview. Do not merge before a verified sender and a successful real inbox test.

Set Worker secrets with Wrangler interactive input or the Cloudflare secrets UI. Never pass keys on command lines, in Vite variables, in chat or in source control.

- BREVO_API_KEY and BREVO_SENDER_EMAIL must belong to a verified Brevo transactional sender.
- OTP_SECRET is an independent cryptographically random value of at least 32 bytes.
- SUPER_ADMIN_EMAIL is the platform owner's verified inbox. APP_URL must be the exact HTTPS portal origin.
- Preserve the existing owner ID. Existing password records remain in their current database. For a new installation use Administrator activation or password recovery to request the private link.

The owner or school principal sets a password using a one-time link (24 hours for activation, 30 minutes for recovery). After password authentication use the email code within five minutes. Resend after 60 seconds. A new code invalidates the old one. Five failed attempts invalidate the challenge. Once verified, routine logins use the password. Password recovery requires verification again. Teacher and student sign-in is unchanged.

Run `node_modules/.bin/tsx --test server/security.test.ts` with simulated email. For real acceptance use a test principal and a controlled inbox on staging. Check invitation delivery, expiry, resend, sign-out, browser refresh and second login. Validate hashing CPU cost on Workers before switching production. Keep the existing deployment until these checks pass.
