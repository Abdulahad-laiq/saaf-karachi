# Saaf Karachi tech stack

## Overview

Saaf Karachi is one Next.js web app. The browser talks to Supabase directly for login, data and photos. The only server code of our own is the recycling route, which keeps the Gemini key private.

    Browser (Next.js, React)
      |-- Supabase: login, reports database, photo storage
      |-- Open-Meteo: feels-like temperature
      |-- OpenStreetMap: map tiles
      |-- /api/recycle (server) --> Google Gemini

## Languages and frameworks

| Tool | Version | Used for |
|---|---|---|
| Next.js (App Router) | 16.5.3 | Pages, routing, the API route, build |
| React | 19.3.1 | User interface |
| TypeScript | 5.9.3 | All application code |
| Tailwind CSS | 4.3.3 | Styling, navy and yellow theme |
| SQL (PostgreSQL) | Supabase | Tables, access rules, functions |

## Libraries

| Library | Version | Used for |
|---|---|---|
| @supabase/supabase-js | 2.121.0 | Login, database, photo storage |
| Leaflet | 1.9.4 | Interactive maps |
| react-leaflet | 5.0.0 | Leaflet inside React |
| Recharts | 3.11.3 | Dashboard chart by area |
| @google/genai | 3.12.0 | Gemini calls |
| browser-image-compression | 2.0.2 | Shrinks photos before upload |
| ESLint | 10.17.0 | Code checks |

## Services

| Service | Used for | Key needed |
|---|---|---|
| Supabase | Database, email and password login, photo storage | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` |
| Google Gemini | Suggests what can be recycled | `GEMINI_API_KEY` (server only) |
| Open-Meteo | Current and peak feels-like temperature | None |
| OpenStreetMap | Map tiles | None |
| Vercel | Hosting with HTTPS | Account |
| GitHub | Source code | Account |

## Pages

| Path | What it does |
|---|---|
| `/` | Map of reports with water and shade points and the heat warning |
| `/report` | Photo, location (current location, town list or map pin) and note |
| `/reports/[id]` | One report: claim, release, mark done with an after photo |
| `/cool` | 4 nearest water and 4 nearest shade points |
| `/login` | Sign up and log in |
| `/dashboard` | Admin only: totals, filters, photo list, map, chart, CSV download |
| `/api/recycle` | Server route that calls Gemini |

## Folders

| Folder | Contents |
|---|---|
| `app/` | Pages and the API route |
| `components/` | Header, login state, maps, chart, heat banner, photo input, report card, logo |
| `lib/` | Supabase client, distance and area logic, heat levels, location, upload, types |
| `lib/cool-points.json` | 10 water points and 70 shade points |
| `supabase/schema.sql` | The whole database setup |

## Database

- `profiles`: id, name, role (`volunteer` or `admin`). Created automatically at sign-up.
- `reports`: photo, latitude, longitude, area, note, status (`open`, `claimed`, `cleaned`), who reported and claimed it, after photo, recycling results and times.
- `photos` storage bucket: public to view, 5 MB limit, JPG, PNG or WebP.

Database functions:

| Function | Who can use it | What it does |
|---|---|---|
| `claim_report` | Logged-in users | Claims an open report |
| `complete_report` | The claimer | Marks it cleaned with an after photo |
| `release_report` | The claimer or an admin | Reopens a claimed report |
| `save_recyclables` | The reporter | Saves Gemini's result once |
| `admin_reports` | Admins | Reports with reporter names |

## Security

- Row level security is on for `profiles` and `reports`.
- Anyone can read reports. Only logged-in users can create them. Only admins can delete them.
- Status changes go through database functions, so users cannot edit them directly.
- Users upload photos only into their own folder.
- Compressing a photo also removes its hidden GPS data.
- The Gemini key stays on the server. `.env.local` is not committed.
- The Gemini prompt tells the model to ignore instructions written inside a photo, and the reply is checked before saving.

## How the main features work

- **Heat warning:** feels-like temperature from Open-Meteo. Levels are rounded from the US National Weather Service heat index table. A "Simulate heatwave" switch is there for demos.
- **Urgent marking:** automatic. A pile that is not cleaned and is within 300 m of a water or shade point is urgent.
- **Nearest places:** straight-line (haversine) distance.
- **Area name:** the nearest of 29 neighbourhood centres.
- **Location:** tries high accuracy GPS, then falls back to Wi-Fi and mobile towers.
- **Recycling:** tries `gemini-3.5-flash-lite`, then `gemini-3.8-flash`, and returns up to 8 items.
- **Live updates:** reports reload every 15 seconds while the page is open.

## Run and deploy

Needs Node.js 20.9 or newer.

    npm install
    npm run dev      # http://localhost:3000
    npm run build    # production build
    npm run lint     # code checks

To deploy, import the GitHub repository at vercel.com and add the three keys as environment variables. See `README.md` for the database and admin setup.

## Limits

- Water and shade points come from OpenStreetMap data and have not been checked in person. Shade points are parks.
- Gemini results are suggestions and can be wrong.
- There are no push notifications or offline mode.

## AI use

Google Gemini runs inside the app. Claude (Anthropic) wrote and tested most of the code and helped plan the project.
