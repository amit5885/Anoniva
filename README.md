# ANONIVA

Get anonymous messages through one link, and answer the ones you like in public.

**[Visit Here](https://anoniva.amitrana.com.np/)**

This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

## Look and name

The name is `SITE_NAME` in `src/lib/site.ts`. Colours for light and dark mode are the variables in `src/app/globals.css`; dark mode follows the visitor's device setting. The fonts, Figtree and Gabarito, are downloaded from Google Fonts during the build and served by the app, so building needs internet access.

## Environment

Copy `.env.sample` to `.env` and fill it in. Set `NEXTAUTH_URL` to the public URL of the app, because links in emails use it.

## Email verification

A new account must enter a 6-digit code that works for 15 minutes. The verify page can send a new code, which replaces the old one, 60 seconds after the last. Sign-ups and new codes together send at most 5 emails an hour to one address. Logging in to an unverified account with the right password opens the verify page.

## Google login

Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` to show "Continue with Google". In Google Cloud, create an OAuth client of type "Web application" with the redirect URI `<your site>/api/auth/callback/google`.

An email that already has a verified account logs in to that account. A new email picks a username first. Such an account has a random password, and "Forgot password?" can set a real one.

## Password reset

"Forgot password?" emails a link that works once, for 30 minutes. The database keeps only a keyed hash of it. The page answers the same whether or not the address has an account.

A reset raises `sessionVersion` on the user. Every login carries the version it was made with and is checked against the database, so older logins stop working on every device. If the database can't be reached, the login is kept.

## Sender privacy and blocking

Users never see who sent a message. To make blocking possible, the app stores a keyed hash of the sender's IP address and the recipient's account for each message. MongoDB deletes it after 30 days, or when the message is deleted. Blocks also last 30 days.

The key is `NEXTAUTH_SECRET`. Keep it private, because anyone with the key and the database could work out sender IPs. Changing it cancels existing blocks.

## Reported messages

Reported messages leave the user's inbox and are saved in the `reports` collection, without anything that identifies the sender. Set `REPORT_EMAIL` to get an email for each one. Reports are not deleted automatically.

## Message filter

Messages with abusive words go to the "Filtered" tab of the dashboard instead of the inbox. The filter is on by default and each user can turn it off. It uses an English word list on the server, so messages are not sent to an outside service. Edit the words in `src/lib/messageFilter.ts`.

## New message emails

Users get one email about new messages, then no more until they open their inbox. The email never shows the message. It is on for new accounts and off for accounts made before this feature; everyone can change it in the inbox settings. These emails count towards the same Resend quota as sign-up codes and password resets.

## Public replies

A message becomes public only when its owner replies to it. Two kinds of messages can never be published: filtered ones, and ones sent before senders were told about public replies (they have no `canPublish` field).

Public pages and APIs must not expose message ids, because a MongoDB id contains the time the message was sent. Profile pages are hidden from search engines.

## Moving old messages

Messages used to be stored inside user records and now have their own `messages` collection. A database from before this change needs a one-time move:

1. Back up the database.
2. Deploy the new version and wait until it is live everywhere. Older messages are hidden until the next step finishes.
3. Copy the messages: `node --env-file=.env scripts/move-messages.mjs`. It checks the counts, keeps the originals and is safe to rerun.
4. Check the app, then remove the old copies: `node --env-file=.env scripts/move-messages.mjs --delete-old`. Do this soon, because messages that users delete still exist in the old copies.

## Tests

```bash
yarn test
```

The tests call the API routes against a temporary MongoDB. The first run downloads a MongoDB binary. Email and AI calls are mocked.

GitHub Actions runs lint, type checks and these tests on pushes to `main` and on pull requests (`.github/workflows/ci.yml`). If you upgrade Yarn, update its version there too.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
