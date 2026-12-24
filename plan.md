# Saaf Karachi plan

Deadline: 5:00 AM PKT, Friday 25 December (Devpost rules). The event page also says 8:00 AM, so check with an organiser.

## Final choices

- Dashboard: admin login only
- Volunteers: sign up and log in with email and password
- Extras: Gemini recycling, "Simulate heatwave" switch, urgent marking near water or shade, chart by area
- Tech: Next.js, Supabase, Leaflet with OpenStreetMap, Open-Meteo, Gemini, Vercel
- Area: all of Karachi
- Look: navy and yellow, menu at the top, Saaf Karachi logo on the left, creator credit in the footer

Every sign-up creates a volunteer. An admin is made by running one line in Supabase (see README).

## Phases

Phases 1 to 5 passed tests on a local copy of Supabase.

- [x] 1. Setup, database, volunteer sign-up and login, admin login
- [x] 2. Report a pile with a photo and location, shown on the map
- [x] 3. Claim a clean-up and mark it done with an after photo
- [x] 4. Heat warning, water and shade points, heatwave switch, urgent marking
- [x] 5. Admin dashboard
- [x] 6. Gemini recycling (tested with real photos and the real Gemini key)
- [ ] 7. Full test, deploy to Vercel, submit on Devpost

## Later changes (tested with sample data)

- Dashboard: clickable totals, search, area filter, sorting, photo list, CSV download
- Dashboard: clickable water and shade totals with map and directions
- Dashboard: removed the "Urgent" and "Typical time to clean" boxes; the chart shows totals on the bars
- Admins start on the dashboard after opening the site
- Report: "Use my current location" and a town list
- Stay cool: "Use my current location", tap the map to correct it, nearest places numbered 1 to 4
- Water points (10) and shade points (70) are numbered on the map

## Still to do

- [ ] Replace report photos that show faces or a stock-photo watermark
- [ ] Deploy to Vercel with the three keys from `.env.local`
- [ ] Test on a phone using the Vercel link, including login and current location
- [ ] Record the video
- [ ] Submit the Vercel link, GitHub link and video on Devpost
