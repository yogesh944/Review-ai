# ReviewHelper

A simple, production-ready QR review drafting assistant built with **Next.js 15 (App Router, TypeScript, Tailwind CSS)**, **Supabase (Postgres)**, and the **Google Gemini API (`@google/genai`)**.

Customers scan a store's QR code, tap a 1–5 star rating, get a fresh AI-drafted review in English, Hindi, or Hinglish, optionally edit it to match their real experience, and tap **Copy & open Google** to paste and post it themselves on Google's official review page. ReviewHelper never posts to Google and never automates any Google account.

## Setup

### 1. Database (Supabase)
1. Create a Supabase project.
2. Open the **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql).
3. Copy your project URL and **service_role** secret key from **Project Settings → API**.

### 2. Environment Variables
Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Server-only Supabase service-role key (never exposed to the client)
- `GEMINI_API_KEY`: Google AI Studio / Gemini API key
- `GEMINI_MODEL`: Gemini model name (e.g. `gemini-2.5-flash`)
- `ADMIN_PASSWORD`: Password required to sign in at `/admin`
- `ADMIN_COOKIE_SECRET` *(optional)*: Dedicated HMAC secret for signing admin session cookies
- `NEXT_PUBLIC_APP_URL` *(optional)*: Canonical origin used when generating QR code links (defaults to the current browser origin)

### 3. Run Locally

```bash
npm install
npm run dev
```

- Customer QR landing page: `http://localhost:3000/r/<slug>`
- Admin dashboard: `http://localhost:3000/admin`

### 4. Deploy to Vercel
1. Push the repository to GitHub/GitLab/Bitbucket and import it into Vercel.
2. Add all environment variables from `.env.example` in the Vercel project settings.
3. Deploy — single Next.js project, no separate backend required.
