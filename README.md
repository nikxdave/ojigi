# Ojigi

Ojigi is a phone-friendly website for business cards. You photograph the front and back of a card, Ojigi reads the text in your browser and fills in the contact details, and every card gets tagged with where you scanned it, the company, the role and the seniority. Search and filter by any of these, from your phone or your computer.

## What it does

- **Capture:** take a photo of the front, then the back (or skip it). Photos are shrunk to about 1600 px before upload.
- **Read:** text recognition runs in the browser with [Tesseract.js](https://github.com/naptha/tesseract.js). The text is parsed into name, title, company, email, phone, website and address, and you can fix anything before saving.
- **Auto-tags:** `company:Acme`, `role:Sales`, `seniority:VP`, `city:Lisbon`, and `event:Web Summit` if you set a current event. You can remove any of them and add your own tags.
- **Find:** search across all text and tags, and filter by where you scanned, the event, the company, the role, the seniority or your own tags.
- **Use:** call, email, open the website, save as a phone contact (vCard), see where you met on a map, and export everything to CSV.
- **Install:** on iPhone, open the site in Safari, tap Share, then **Add to Home Screen**. It opens full screen like an app.

## Stack

Next.js (App Router) + Tailwind, with Supabase for sign-in, the Postgres database and private photo storage. Row Level Security ensures each person sees only their own cards.

## Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. In the Supabase **SQL Editor**, paste and run [`supabase/schema.sql`](supabase/schema.sql). It creates the `cards` table, the private `card-images` bucket, and the access rules.
3. In **Project Settings > API**, copy the project URL and the anon (publishable) key into `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
4. In **Authentication > URL Configuration**, set the Site URL to where the app runs (for example `http://localhost:3000`, and later your Vercel URL), so email confirmation links come back to the app.
5. Run it:
   ```bash
   npm install
   npm run dev
   ```

To try it on your phone during development, deploy it (below). The camera and location need HTTPS, which `localhost` on your computer has but your local network address does not.

## Deploy

1. Import the repository at [vercel.com/new](https://vercel.com/new).
2. Add the two `NEXT_PUBLIC_SUPABASE_*` variables in the Vercel project settings.
3. Deploy, then add the Vercel URL to the Supabase Site URL and Redirect URLs.

## Notes

- Location: the browser asks once for permission. The city comes from the free [BigDataCloud](https://www.bigdatacloud.com/free-api/free-reverse-geocode-to-city-api) client-side reverse geocoder. Only the coordinates go to it.
- OCR language data (about 4 MB) is downloaded from a CDN the first time you scan, then cached by the browser.
