# Saaf Karachi

Report a garbage pile with a photo and location, let volunteers claim and finish the clean-up, and see heat warnings with nearby water and shade.

Built for CodeStorm Karachi, Hack Day 2026. Track: Saaf Karachi.

## Features

- Volunteer sign-up and login; admin login for the dashboard
- Report a pile with photo and GPS or map pin
- Claim a clean-up, then mark it done with an after photo
- Heat warning from live feels-like temperature, with a "Simulate heatwave" demo switch
- Water and shade points, and "urgent" marking for piles within 300 m of one
- Admin dashboard: totals, report list with photos, map, chart by area, recyclables
- Gemini suggests what can be recycled from the photo

## Tech

Next.js, TypeScript, Tailwind CSS, Supabase (database, login, photos), Leaflet and OpenStreetMap, Open-Meteo, Google Gemini, Recharts, Vercel.

## Setup

Needs Node.js 20.9 or newer.

1. **Supabase:** create a free project at https://supabase.com.
   - SQL Editor: paste all of `supabase/schema.sql` and press Run.
   - Authentication > Sign In / Providers > Email: turn **Confirm email** off, then save.
2. **Gemini:** create a key at https://aistudio.google.com/apikey.
3. Copy `.env.example` to `.env.local` and fill in the three values.
4. Run:

       npm install
       npm run dev

   Open http://localhost:3000.

## Make an admin

Sign up in the app first, then run this in the Supabase SQL Editor with your email:

    update public.profiles set role = 'admin'
    where id = (select id from auth.users where email = 'you@example.com');

Log out and log in again. The Dashboard tab appears.

## Deploy

1. Push this folder to a public GitHub repo (`.env.local` is ignored, so keys stay private).
2. At https://vercel.com import the repo and add the three variables from `.env.local`.

Phone GPS only works over HTTPS, so test on the Vercel link.

## How AI was used

- In the app: Google Gemini looks at each report photo and suggests what can be recycled. Results are labelled as AI suggestions.
- While building: Claude (Anthropic) wrote and tested most of the code and helped plan the project.

## Data notes

Water and shade points come from OpenStreetMap (via Overture Maps) and have not been checked in person. Shade points are parks. Map data © OpenStreetMap contributors. Weather data by Open-Meteo.
