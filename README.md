# AgentMeet

AgentMeet is a local MVP that demonstrates personal AI scheduling agents negotiating meeting times with each other using privacy-safe Outlook Calendar availability.

Each user has a personal scheduling agent. A requester can ask for a meeting, the requester agent contacts other in-platform users' agents through a minimal A2A-style protocol layer, each participant agent checks only its owner's calendar, and only free/busy availability is exchanged.

## Tech Stack

- Next.js 16 App Router
- TypeScript
- Tailwind CSS
- Prisma with PostgreSQL/Supabase
- NextAuth v4 with Microsoft/Azure AD provider
- Microsoft Graph REST API
- Vitest
- Demo mode with deterministic fake calendars

## Install

```bash
npm install
```

## Configure Environment

Create `.env` from `.env.example`:

```bash
cp .env.example .env
```

Set at minimum:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/agentmeet?schema=public"
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="replace-with-a-random-secret"
DEMO_MODE="true"
```

For Supabase, use the project Postgres connection string as `DATABASE_URL`.

## Database

Generate the Prisma client:

```bash
npm run prisma:generate
```

Apply migrations:

```bash
npx prisma migrate dev
```

## Start Dev Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Demo Mode

Demo mode works without Microsoft credentials. It still needs the database configured and migrated.

Demo users:

- `hunter@example.com`
- `alice@example.com`
- `ben@example.com`

Fake calendars:

- Hunter busy Tuesday 09:00-10:00
- Alice busy Tuesday 11:00-12:00
- Ben busy Tuesday 15:00-16:00

Demo prompt:

```text
Schedule a 45 minute meeting with alice@example.com and ben@example.com next week about VTG proposal
```

Use "Try demo mode" on the landing page to sign in as Hunter.

## Microsoft Entra Setup

Create an app registration in Microsoft Entra ID.

Required redirect URI:

```text
http://localhost:3000/api/auth/callback/azure-ad
```

Required delegated Microsoft Graph scopes:

- `openid`
- `profile`
- `email`
- `offline_access`
- `User.Read`
- `Calendars.ReadBasic`
- `Calendars.ReadWrite`

Then set:

```env
MICROSOFT_CLIENT_ID="..."
MICROSOFT_CLIENT_SECRET="..."
MICROSOFT_TENANT_ID="common"
DEMO_MODE="false"
```

`DEMO_MODE=true` can stay enabled during local testing if you want both demo and Microsoft sign-in options.

## Security Notes

- Microsoft Graph calls run server-side only.
- Access and refresh tokens are encrypted with AES-GCM using `NEXTAUTH_SECRET` before storage when possible.
- TODO for production: move OAuth token encryption to managed KMS/secrets infrastructure and rotate keys safely.
- A2A HTTP message endpoints are internal-only for this MVP and require `x-agentmeet-internal`.
- TODO for production: signed A2A requests and external agent authentication.
- Calendar event titles, descriptions, locations, attendees, and raw event payloads are never sent in A2A availability artifacts.

## Tests

```bash
npm test
npm run lint
npm run build
```

Covered areas:

- Meeting parser
- Busy-to-free conversion
- Slot intersection
- Slot ranking
- A2A availability privacy
- Demo task status transitions

## Current Limitations

- Only in-platform participants are supported.
- External emails fail with `external participants are not supported yet`.
- The A2A layer is intentionally minimal and not full A2A spec compliant.
- The optional LLM parser path is stubbed; deterministic parsing is the MVP path.
- No notifications.
- No recurring meeting support.
- No production key management.
- Approval always creates the event from the requester account.

## Roadmap

- External A2A agent discovery
- Signed A2A messages
- Google Calendar support
- Group chat agent negotiation
- Auto-approval policies
- Agenda generation
- Meeting transcript summarisation
- Report generation
- Slide deck generation
- Mobile PWA polish
- Notification system