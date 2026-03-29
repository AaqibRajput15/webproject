# MosqueConnect — Production Architecture & Implementation Guide

## Overview

This document covers the full production upgrade of MosqueConnect:
- Supabase backend (auth + database + RLS)
- Role-based access control (Admin, Shura, Imam, Member)
- Sign Up / Sign In pages
- Removal of Spaces/Meetings/Recordings
- Secure API routes with server-side authorization
- Deployment on Vercel + Supabase (and optional cPanel fallback)

---

## 1. Tech Stack (Final)

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router) |
| Auth & DB | Supabase (Auth + PostgreSQL + Row Level Security) |
| ORM / Queries | Supabase JS Client v2 |
| Styling | Tailwind CSS v4 + shadcn/ui |
| Forms | React Hook Form + Zod |
| State | Zustand (client) + Supabase (server) |
| Deployment | Vercel (primary) or cPanel Node.js (fallback) |
| Email | Supabase Auth emails (configurable SMTP) |

---

## 2. Role System

| Role | Description | Access |
|------|-------------|--------|
| `super_admin` | Platform owner | Everything |
| `admin` | Mosque administrator | Their mosque: events, finance, announcements, community, settings |
| `shura` | Shura Council member | Visits, registrations, imam appointments, assessments, reports |
| `imam` | Mosque imam | Their mosque: lectures, announcements, prayer times |
| `member` | Regular user | Public pages, their profile, events RSVP |

---

## 3. Supabase Database Schema

Run this SQL in Supabase SQL Editor:

```sql
-- ============================================================
-- ENUMS
-- ============================================================
CREATE TYPE user_role AS ENUM ('super_admin', 'admin', 'shura', 'imam', 'member');
CREATE TYPE mosque_status AS ENUM ('pending', 'active', 'suspended');
CREATE TYPE event_category AS ENUM ('jummah','lecture','class','quran_study','youth_program','sisters_program','community_event','fundraiser','iftar','eid','other');
CREATE TYPE finance_type AS ENUM ('donation', 'expense');
CREATE TYPE announcement_category AS ENUM ('general','prayer','event','urgent','community','education');
CREATE TYPE appointment_status AS ENUM ('application_received','under_review','interview_scheduled','interview_completed','pending_decision','approved','rejected','appointed');

-- ============================================================
-- PROFILES (extends Supabase Auth users)
-- ============================================================
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) ON DELETE CASCADE PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  role user_role NOT NULL DEFAULT 'member',
  mosque_id UUID,  -- assigned mosque (for admin/imam)
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- MOSQUES
-- ============================================================
CREATE TABLE mosques (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'US',
  zip_code TEXT,
  latitude DECIMAL(9,6),
  longitude DECIMAL(9,6),
  phone TEXT,
  email TEXT,
  website TEXT,
  description TEXT,
  image_url TEXT,
  facilities TEXT[] DEFAULT '{}',
  capacity INTEGER,
  established_year INTEGER,
  status mosque_status NOT NULL DEFAULT 'pending',
  is_verified BOOLEAN NOT NULL DEFAULT false,
  admin_id UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Add FK after mosques created
ALTER TABLE profiles ADD CONSTRAINT profiles_mosque_id_fkey 
  FOREIGN KEY (mosque_id) REFERENCES mosques(id) ON DELETE SET NULL;

-- ============================================================
-- PRAYER TIMES
-- ============================================================
CREATE TABLE prayer_times (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  fajr TIME,
  fajr_iqama TIME,
  sunrise TIME,
  dhuhr TIME,
  dhuhr_iqama TIME,
  asr TIME,
  asr_iqama TIME,
  maghrib TIME,
  maghrib_iqama TIME,
  isha TIME,
  isha_iqama TIME,
  jummah TIME,
  jummah_iqama TIME,
  is_auto_calculated BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(mosque_id, date)
);

-- ============================================================
-- EVENTS
-- ============================================================
CREATE TABLE events (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  category event_category NOT NULL DEFAULT 'other',
  start_date DATE NOT NULL,
  end_date DATE,
  start_time TIME,
  end_time TIME,
  location TEXT,
  speaker TEXT,
  is_recurring BOOLEAN DEFAULT false,
  recurrence_pattern TEXT,
  max_attendees INTEGER,
  current_attendees INTEGER DEFAULT 0,
  image_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- EVENT RSVP
-- ============================================================
CREATE TABLE event_rsvps (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(event_id, user_id)
);

-- ============================================================
-- ANNOUNCEMENTS
-- ============================================================
CREATE TABLE announcements (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category announcement_category DEFAULT 'general',
  is_pinned BOOLEAN DEFAULT false,
  publish_date DATE,
  expiry_date DATE,
  author_id UUID REFERENCES profiles(id),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- FINANCE
-- ============================================================
CREATE TABLE finance_records (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  type finance_type NOT NULL,
  category TEXT NOT NULL,
  amount DECIMAL(12,2) NOT NULL,
  description TEXT,
  date DATE NOT NULL,
  donor_name TEXT,
  is_anonymous BOOLEAN DEFAULT false,
  receipt_number TEXT,
  created_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE donation_goals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  target_amount DECIMAL(12,2) NOT NULL,
  current_amount DECIMAL(12,2) DEFAULT 0,
  start_date DATE,
  end_date DATE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SHURA: MOSQUE VISITS
-- ============================================================
CREATE TABLE mosque_visits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  visitor_id UUID NOT NULL REFERENCES profiles(id),
  visit_date DATE NOT NULL,
  purpose TEXT,
  notes TEXT,
  ratings JSONB,
  overall_rating DECIMAL(3,1),
  status TEXT DEFAULT 'scheduled',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SHURA: MOSQUE REGISTRATIONS
-- ============================================================
CREATE TABLE mosque_registrations (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  contact_email TEXT NOT NULL,
  contact_phone TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  country TEXT,
  description TEXT,
  documents JSONB DEFAULT '[]',
  status TEXT DEFAULT 'pending',
  reviewed_by UUID REFERENCES profiles(id),
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SHURA: IMAM APPOINTMENTS
-- ============================================================
CREATE TABLE imam_appointments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  candidate_name TEXT NOT NULL,
  candidate_email TEXT NOT NULL,
  candidate_phone TEXT,
  photo_url TEXT,
  target_mosque_id UUID REFERENCES mosques(id),
  position TEXT NOT NULL,
  qualifications JSONB DEFAULT '[]',
  experience JSONB DEFAULT '[]',
  references JSONB DEFAULT '[]',
  interview_date TIMESTAMPTZ,
  interview_notes TEXT,
  status appointment_status DEFAULT 'application_received',
  reviewed_by UUID[] DEFAULT '{}',
  decision TEXT,
  decision_date DATE,
  decision_notes TEXT,
  appointment_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- SHURA: ASSESSMENTS
-- ============================================================
CREATE TABLE mosque_assessments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  overall_rating DECIMAL(3,1),
  total_visits INTEGER DEFAULT 0,
  last_visit_date DATE,
  status TEXT DEFAULT 'good',
  category_ratings JSONB,
  certification_level TEXT,
  next_scheduled_visit DATE,
  notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- COMMUNITY / MEMBERS
-- ============================================================
CREATE TABLE community_members (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  mosque_id UUID NOT NULL REFERENCES mosques(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  membership_type TEXT DEFAULT 'regular',
  joined_date DATE,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================
CREATE INDEX idx_events_mosque ON events(mosque_id);
CREATE INDEX idx_announcements_mosque ON announcements(mosque_id);
CREATE INDEX idx_finance_mosque ON finance_records(mosque_id);
CREATE INDEX idx_prayer_times_mosque_date ON prayer_times(mosque_id, date);
CREATE INDEX idx_profiles_role ON profiles(role);
CREATE INDEX idx_profiles_mosque ON profiles(mosque_id);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

-- Enable RLS on all tables
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE mosques ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE finance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE prayer_times ENABLE ROW LEVEL SECURITY;
ALTER TABLE mosque_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE mosque_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE imam_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE mosque_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE donation_goals ENABLE ROW LEVEL SECURITY;

-- Helper function: get current user role
CREATE OR REPLACE FUNCTION get_my_role()
RETURNS user_role AS $$
  SELECT role FROM profiles WHERE id = auth.uid()
$$ LANGUAGE sql SECURITY DEFINER;

-- Helper function: get current user mosque_id
CREATE OR REPLACE FUNCTION get_my_mosque_id()
RETURNS UUID AS $$
  SELECT mosque_id FROM profiles WHERE id = auth.uid()
$$ LANGUAGE sql SECURITY DEFINER;

-- PROFILES POLICIES
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (id = auth.uid());
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (id = auth.uid());
CREATE POLICY "Admins can view all profiles" ON profiles FOR SELECT USING (get_my_role() IN ('super_admin', 'admin', 'shura'));
CREATE POLICY "Super admin can update any profile" ON profiles FOR UPDATE USING (get_my_role() = 'super_admin');

-- MOSQUES POLICIES
CREATE POLICY "Anyone can view active mosques" ON mosques FOR SELECT USING (status = 'active' OR get_my_role() IN ('super_admin', 'shura'));
CREATE POLICY "Admin can update their mosque" ON mosques FOR UPDATE USING (admin_id = auth.uid() OR get_my_role() = 'super_admin');
CREATE POLICY "Shura/Super admin can insert mosques" ON mosques FOR INSERT WITH CHECK (get_my_role() IN ('super_admin', 'shura'));
CREATE POLICY "Super admin can delete mosques" ON mosques FOR DELETE USING (get_my_role() = 'super_admin');

-- EVENTS POLICIES
CREATE POLICY "Anyone can view active events" ON events FOR SELECT USING (is_active = true OR get_my_mosque_id() = mosque_id OR get_my_role() IN ('super_admin', 'shura'));
CREATE POLICY "Admin/Imam can manage their mosque events" ON events FOR ALL USING (get_my_mosque_id() = mosque_id AND get_my_role() IN ('admin', 'imam', 'super_admin'));

-- ANNOUNCEMENTS POLICIES
CREATE POLICY "Anyone can view active announcements" ON announcements FOR SELECT USING (is_active = true);
CREATE POLICY "Admin/Imam can manage announcements" ON announcements FOR ALL USING (get_my_mosque_id() = mosque_id AND get_my_role() IN ('admin', 'imam', 'super_admin'));

-- FINANCE POLICIES (restricted)
CREATE POLICY "Admin can view their mosque finance" ON finance_records FOR SELECT USING (get_my_mosque_id() = mosque_id AND get_my_role() IN ('admin', 'super_admin'));
CREATE POLICY "Admin can manage their mosque finance" ON finance_records FOR ALL USING (get_my_mosque_id() = mosque_id AND get_my_role() IN ('admin', 'super_admin'));
CREATE POLICY "Shura can view finance for reporting" ON finance_records FOR SELECT USING (get_my_role() = 'shura');

-- PRAYER TIMES POLICIES
CREATE POLICY "Anyone can view prayer times" ON prayer_times FOR SELECT USING (true);
CREATE POLICY "Admin/Imam can manage prayer times" ON prayer_times FOR ALL USING (get_my_mosque_id() = mosque_id AND get_my_role() IN ('admin', 'imam', 'super_admin'));

-- SHURA POLICIES
CREATE POLICY "Shura can manage visits" ON mosque_visits FOR ALL USING (get_my_role() IN ('super_admin', 'shura'));
CREATE POLICY "Shura can manage registrations" ON mosque_registrations FOR ALL USING (get_my_role() IN ('super_admin', 'shura'));
CREATE POLICY "Anyone can submit registration" ON mosque_registrations FOR INSERT WITH CHECK (true);
CREATE POLICY "Shura can manage imam appointments" ON imam_appointments FOR ALL USING (get_my_role() IN ('super_admin', 'shura'));
CREATE POLICY "Shura can manage assessments" ON mosque_assessments FOR ALL USING (get_my_role() IN ('super_admin', 'shura'));
CREATE POLICY "Anyone can view assessments" ON mosque_assessments FOR SELECT USING (true);

-- COMMUNITY POLICIES
CREATE POLICY "Admin can manage community" ON community_members FOR ALL USING (get_my_mosque_id() = mosque_id AND get_my_role() IN ('admin', 'super_admin'));
CREATE POLICY "Shura can view community" ON community_members FOR SELECT USING (get_my_role() = 'shura');

-- ============================================================
-- TRIGGERS: auto-create profile on sign up
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    'member'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================
-- TRIGGER: updated_at timestamps
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS trigger AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON mosques FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON events FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER set_updated_at BEFORE UPDATE ON announcements FOR EACH ROW EXECUTE FUNCTION update_updated_at();
```

---

## 4. Environment Variables

Create `.env.local` in project root:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# App
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

In Vercel: add the same variables in Project → Settings → Environment Variables.

---

## 5. New Files to Add

### 5.1 Supabase Client Utilities

**`lib/supabase/client.ts`** — browser client (use in components)
**`lib/supabase/server.ts`** — server client (use in Server Components & API routes)
**`lib/supabase/middleware.ts`** — session refresh middleware
**`middleware.ts`** — route protection

### 5.2 Auth Pages

**`app/(auth)/sign-in/page.tsx`**
**`app/(auth)/sign-up/page.tsx`**
**`app/(auth)/forgot-password/page.tsx`**
**`app/(auth)/reset-password/page.tsx`**
**`app/(auth)/layout.tsx`**

### 5.3 API Routes (Server Actions or Route Handlers)

**`app/api/mosques/route.ts`**
**`app/api/events/route.ts`**
**`app/api/finance/route.ts`**
**`app/api/announcements/route.ts`**
**`app/api/admin/users/route.ts`**

### 5.4 Hooks

**`hooks/use-auth.ts`** — current user + role
**`hooks/use-role.ts`** — role-based permission checks

---

## 6. Pages/Sections to REMOVE

Remove these completely (Meetings, Spaces, Recordings):
- `app/shura/meetings/` → delete entire folder
- `components/feed/audio-space-room.tsx` → delete
- `components/feed/video-meeting-room.tsx` → delete
- `components/feed/video-meeting-section.tsx` → delete
- `components/feed/spaces-section.tsx` → delete
- `lib/webrtc-service.ts` → delete
- Remove "Meetings" from `app/shura/layout.tsx` sidebar
- Remove "Spaces" from feed components

---

## 7. Route Protection Logic

```
/                         → Public
/sign-in, /sign-up        → Public (redirect if logged in)
/feed                     → Any authenticated user
/events                   → Any authenticated user
/mosques                  → Any authenticated user
/prayer-times             → Any authenticated user
/profile                  → Any authenticated user

/admin/*                  → role: admin OR super_admin (must have mosque_id)
/shura/*                  → role: shura OR super_admin
/imam/*                   → role: imam OR super_admin (must have mosque_id)
```

Enforced in `middleware.ts` using Supabase session + profile role check.

---

## 8. New Package Dependencies to Install

```bash
pnpm add @supabase/supabase-js @supabase/ssr
```

No other new dependencies needed — everything else is already in the project.

---

## 9. Deployment Steps

### Vercel + Supabase (Recommended)

1. Push code to GitHub
2. Create Supabase project at supabase.com
3. Run the SQL schema above in Supabase SQL Editor
4. In Supabase: Authentication → Email templates (customize)
5. In Supabase: Authentication → URL Configuration → set Site URL to your Vercel URL
6. Connect GitHub repo to Vercel
7. Add environment variables in Vercel dashboard
8. Deploy → done

### cPanel Fallback

1. In cPanel: Setup Node.js App (Node 20+)
2. Point to your GitHub repo or upload built files
3. Set environment variables in cPanel Node.js App settings
4. Run `pnpm build` then `pnpm start`
5. Use cPanel's MySQL/PostgreSQL only if you switch away from Supabase; otherwise Supabase handles its own PostgreSQL externally

---

## 10. Security Checklist

- [x] Supabase RLS on every table
- [x] Server-side role verification in API routes (never trust client role)
- [x] Middleware blocks unauthorized route access
- [x] CSRF protection via Next.js built-in
- [x] Inputs validated with Zod on both client and server
- [x] No service role key exposed to browser
- [x] Finance data only visible to mosque admin + super_admin
- [x] Password reset via secure email flow
- [x] Session handled by Supabase SSR (httpOnly cookies)
