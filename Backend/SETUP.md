# MosqueConnect — Developer Setup Guide

## Prerequisites

- Node.js 20+
- pnpm (`npm install -g pnpm`)
- Git
- A Supabase account (free tier works)
- A Vercel account (free tier works)

---

## Step 1 — Clone & Install

```bash
git clone https://github.com/your-org/mosqueconnect.git
cd mosqueconnect
pnpm install
```

---

## Step 2 — Create Supabase Project

1. Go to [supabase.com](https://supabase.com) → New Project
2. Choose a region close to your users (e.g. `ap-south-1` for Pakistan)
3. Copy your **Project URL** and **anon public key** from Settings → API

---

## Step 3 — Apply Database Schema

1. In Supabase → SQL Editor → New Query
2. Paste the full SQL from `PRODUCTION_PLAN.md` Section 3
3. Click **Run**
4. Verify tables were created in Table Editor

---

## Step 4 — Configure Auth

In Supabase → Authentication:

1. **Email settings**: Enable "Confirm email" (recommended for production)
2. **URL Configuration**:
   - Site URL: `https://your-domain.com` (or `http://localhost:3000` for dev)
   - Redirect URLs: add `https://your-domain.com/auth/callback`
3. **Email templates**: Customize the confirm email / reset password templates (optional but recommended)

---

## Step 5 — Environment Variables

```bash
cp .env.example .env.local
```

Edit `.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Step 6 — Remove Deleted Files

Delete these files/folders from your project (Meetings/Spaces/Recordings):

```bash
rm -rf app/shura/meetings
rm -f components/feed/audio-space-room.tsx
rm -f components/feed/video-meeting-room.tsx
rm -f components/feed/video-meeting-section.tsx
rm -f components/feed/spaces-section.tsx
rm -f lib/webrtc-service.ts
```

Replace these with the new versions from this package:
- `app/admin/layout.tsx` → new version with real auth
- `app/shura/layout.tsx` → new version (meetings removed)
- `components/header.tsx` → new version with real auth
- `middleware.ts` → new file (root of project)

Add these new files:
- `lib/supabase/client.ts`
- `lib/supabase/server.ts`
- `hooks/use-auth.ts`
- `app/(auth)/sign-in/page.tsx`
- `app/(auth)/sign-up/page.tsx`
- `app/(auth)/forgot-password/page.tsx`
- `app/auth/callback/route.ts`
- `app/unauthorized/page.tsx`
- `app/api/events/route.ts`
- `app/api/finance/route.ts`
- `app/api/announcements/route.ts`
- `app/api/mosques/route.ts`
- `app/api/admin/users/route.ts`
- `package.json` → updated with Supabase packages

---

## Step 7 — Run Locally

```bash
pnpm dev
```

Visit `http://localhost:3000`

**Test the auth flow:**
1. Go to `/sign-up` → create an account
2. Confirm email → you'll be redirected to `/feed`
3. Go to Supabase → Table Editor → profiles → manually set your role to `super_admin`
4. Now test `/admin` and `/shura` — you should have full access

---

## Step 8 — Create First Super Admin

After your first sign-up, go to Supabase → Table Editor → `profiles` → find your row → edit `role` → set to `super_admin`. From then on you can manage all other users via the Admin API.

---

## Step 9 — Deploy to Vercel

1. Push your code to GitHub
2. Go to [vercel.com](https://vercel.com) → New Project → Import from GitHub
3. Add environment variables (same as `.env.local`) in Vercel dashboard
4. Update Supabase Auth → URL Configuration → Site URL → your Vercel URL
5. Deploy

---

## Step 10 — (Optional) cPanel Deployment

If deploying to cPanel instead of or alongside Vercel:

1. In cPanel → **Setup Node.js App**:
   - Node.js version: 20.x
   - Application mode: Production
   - Application root: `/home/youraccount/mosqueconnect`
   - Application URL: your domain
   - Application startup file: `server.js`

2. Upload built files or configure GitHub auto-deploy if your cPanel supports it

3. In cPanel Node.js App → Environment Variables, add the same 4 variables

4. Run:
   ```bash
   pnpm install
   pnpm build
   ```

5. Your database remains on Supabase (hosted PostgreSQL) — no need to use cPanel's MySQL/phpMyAdmin for this app. cPanel just runs the Next.js Node server.

---

## Role Assignment Guide

After users sign up (they get `member` role by default), a super_admin can promote them via:

**Supabase Table Editor** (simple):
1. Go to `profiles` table
2. Find the user row
3. Edit `role` column

**Via API** (programmatic):
```bash
PATCH /api/admin/users?id=USER_UUID
Body: { "role": "admin", "mosque_id": "MOSQUE_UUID" }
Authorization: must be logged in as super_admin
```

**Role → Access mapping:**
| Role | Can access |
|------|-----------|
| `member` | `/feed`, `/events`, `/mosques`, `/prayer-times`, `/profile` |
| `imam` | Above + `/imam/*` (coming soon) |
| `admin` | Above + `/admin/*` (their mosque only) |
| `shura` | Above + `/shura/*` (all mosques, read finance) |
| `super_admin` | Everything + user management + mosque approval |

---

## Security Notes

- The `SUPABASE_SERVICE_ROLE_KEY` bypasses RLS — only used in trusted server contexts (`app/api/admin/*`), never in browser code
- All role checks happen server-side in API routes and middleware, in addition to Supabase RLS
- Passwords are managed entirely by Supabase Auth — we never store or see them
- Sessions use httpOnly cookies managed by `@supabase/ssr`
- Finance data is double-protected: RLS policy + API route role check
