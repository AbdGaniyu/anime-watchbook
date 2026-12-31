# 100 anime in 2027

A static page plus a Supabase database. No build step.

## How it fits together

- `index.html` is the whole app. `config.js` holds the public Supabase URL and key.
- `supabase/migrations/` holds the database: three locked tables, and the functions the app calls. It is already applied to the hosted project.
- To see the invite code, run `select code from public.crew;` in the Supabase SQL Editor. Don't commit it.

## Put it online

1. Import this repo in Vercel with the "Other" preset and no build command. Any static host works too.
2. Open the site, then enter your name and the invite code.
3. Under The race, use "Copy invite link" and send it to your friends.

To run it on your computer, serve the folder with `npx serve` and open the address it prints.

## Use a different Supabase project

Run the migration files in that project's SQL Editor, in order, then change the two values in `config.js`.

## Good to know

- Each player's key is stored in their browser. "Open my card on another phone" copies a private link that signs them in elsewhere. Someone who clears their browser without that link loses access to their card.
- Friends can see each other's cards but can only change their own.
- Profile pictures are cropped and shrunk on the player's device, then stored in the `players` table as small JPEGs.
- To remove a player, delete their row from the `players` table in Supabase. Their entries go with it.
- With the `config.js` values left empty, the app still works for one person and saves in that browser only.
- AniList's terms restrict list and tracker services. Email contact@anilist.co before opening this to the public.
