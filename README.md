# 100 anime in 2027

A static page plus a Supabase database. No build step.

## Set it up

1. **Database.** Create a Supabase project. Open SQL Editor, paste in all of `schema.sql`, and press Run. The result is your group's invite code.
2. **Keys.** In Supabase, open Project Settings > API. Copy the project URL and the public key ("publishable" or "anon") into `config.js`. Never use the secret or `service_role` key here.
3. **Host it.** Push this folder to a GitHub repo and import it in Vercel with the "Other" preset and no build command. Any static host works too.
4. **Join first.** Open your site, enter your name and the invite code. Then use "Copy invite link" under The race and send it to your friends.

## Good to know

- Each player's key is stored in their browser. "Open my card on another phone" copies a private link that signs them in elsewhere. Someone who clears their browser without that link loses access to their card.
- Friends can see each other's cards but can only change their own.
- To remove a player, delete their row from the `players` table in Supabase. Their entries go with it.
- With `config.js` left empty, the app still works for one person and saves in that browser only.
- AniList's terms restrict list and tracker services. Email contact@anilist.co before opening this to the public.
