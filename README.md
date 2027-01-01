# 100 anime in 2027

Finish 100 anime in 2027 and race your friends. A static web app plus a Supabase database, with no build step.

## What it does

- A 100-square stamp card, with pace and a daily target
- Episode logging, ratings, one-line reviews and a want-to-watch list
- A ranked race, an activity feed with reactions, and a monthly challenge
- Badges, yearly stats, a weekly recap image and a year story to share
- Search, covers and list import from AniList
- Installs to the home screen, opens offline, and syncs changes when the connection returns

## How it fits together

| File | What it is |
| --- | --- |
| `index.html`, `app.css` | The page and its styles |
| `js/app.js` | The app: saving, drawing, dialogs, images |
| `js/data.js` | Pace, badges, challenges and quick picks, with no page or network code |
| `sw.js`, `manifest.webmanifest`, `icons/` | Home screen install and the offline copy |
| `config.js` | The public Supabase URL and key |
| `supabase/migrations/` | The database: locked tables, and the functions the app calls |

To see the invite code, run `select code from public.crew;` in the Supabase SQL Editor. Don't commit it.

## Run it

- **Online:** import the repo in Vercel with the "Other" preset and no build command. Any static host works, including GitHub Pages.
- **On your computer:** run `npx serve` in this folder and open the address it prints.
- **With another Supabase project:** run the migration files in its SQL Editor, in order, then change `config.js`.

## Good to know

- Players sign in on a new device with their name, the invite code and a 6-digit PIN. Five wrong PINs lock that name for 15 minutes. PINs are stored hashed.
- If someone forgets their PIN, any device that is still signed in can set a new one from the profile menu.
- Friends can see each other's cards but can only change their own.
- To remove a player, delete their row from the `players` table. Everything of theirs goes with it.
- When you add or rename a file the app needs, add it to `FILES` in `sw.js`, or it won't open offline.
- Without values in `config.js`, the app works for one person and saves in that browser only.
- AniList's terms restrict list and tracker services. Email contact@anilist.co before opening this to the public.
