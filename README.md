# BizReviews

A multi-tenant QR review drafting and feedback platform built with **Next.js 15 (App Router, TypeScript, Tailwind CSS)**, **Supabase (Auth, Postgres & Realtime)**, and the **Google Gemini API (`@google/genai`)**.

Brands self-register with **Google (Gmail)** or **Email & Password** to create their own store review link (`/r/<slug>`) and custom QR standee. Customers who tap **4–5★** get an AI-drafted Google review tailored to the brand's recommended keywords in English, Hindi, or Hinglish and tap **Copy & open Google** to post directly; customers who tap **1–3★** go straight to the brand's WhatsApp with quick issue tags and an instant template. A dedicated **Platform Super-Admin (`/super-admin`)** panel lets the platform owner monitor registered brands, brand categories, locations, and real-time usage.

## Setup

### 1. Database & Auth (Supabase)
1. Create a Supabase project.
2. Open the **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql).
3. In **Authentication → Providers**, enable **Email** and **Google** (configure your Google Cloud OAuth Client ID and Secret with Supabase's callback URL).
4. In **Authentication → URL Configuration**, add redirect URLs:
   - `http://localhost:3000/auth/callback`
   - `https://<your-domain>/auth/callback`
5. Copy your project URL, **anon / publishable** key, and **service_role** secret key from **Project Settings → API**.

### 2. Environment Variables
Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

- `SUPABASE_URL`: Your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Server-only Supabase service-role key (never exposed to the client)
- `SUPABASE_ANON_KEY` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase anon/publishable key for SSR auth
- `GEMINI_API_KEY`: Google AI Studio / Gemini API key
- `GEMINI_MODEL`: Gemini model name (e.g. `gemini-3.5-flash-lite`)
- `SUPERADMIN_EMAILS`: Comma-separated verified Gmail/email address(es) granted `/super-admin` access
- `NEXT_PUBLIC_APP_URL` *(optional)*: Canonical origin used for QR code links and OAuth callbacks

### 3. Run Locally

```bash
npm install
npm run dev
```

- Landing page: `http://localhost:3000/`
- Brand Sign In / Sign Up: `http://localhost:3000/login` & `http://localhost:3000/signup`
- Brand Store Dashboard (1 store per account): `http://localhost:3000/admin`
- Platform Super-Admin Panel: `http://localhost:3000/super-admin`
- Customer QR landing page: `http://localhost:3000/r/<slug>`

### 4. Deploy to Vercel
1. Push the repository to GitHub/GitLab/Bitbucket and import it into Vercel.
2. Add all environment variables from `.env.example` in Vercel Project Settings.
3. Add your Vercel domain's `/auth/callback` URL in Supabase **Authentication → URL Configuration**.
