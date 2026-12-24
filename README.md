# Hallow Coordinator

**Live site:** https://hallow-coordinator.pages.dev (Cloudflare Pages; also https://workerbee101.github.io/hallow-coordinator/)

**Demo, no sign-up:** https://hallow-coordinator.pages.dev/demo.html shows the app with made-up neighbors. It is linked from the sign-in screen ("Just looking?"), keeps changes only in that browser, and its security policy blocks every network connection, so it can never reach the real neighborhood data.

A neighborhood Halloween planning web app, built from the Contact Hub template. It runs in any browser, phone or computer, with nothing to install.

Neighbors join from an invite link, text or QR code, then:

- **Put their home on the map**, either the exact address (type it or tap the house) or **just their area**: they tap near their house and the app saves a circle covering about 5, 9 or 15 houses. The tapped spot is never saved.
- **Say if they're decorating** this year, with a theme, a checklist of features (live band, fire trucks, projector show, fog, walk-through, full-size bars, teal pumpkin and more) and notes.
- **Log past years**: turnout (light, medium, heavy), whether it rained, about how many trick-or-treaters, what they had, and notes.
- **Upload photos** of past setups.
- **Chat** about any home's decorations, and in three planning channels: `#general-chatter`, `#lessons-learned` and `#2027-planning`. Reply in a thread under any message, @mention a neighbor (they get a notification on the bell), add emoji, and post GIFs or the built-in Halloween stickers.
- **Sign up** for parties and jobs (grill, candy table, traffic cones, cleanup...), with slots that fill up.
- **Play the snowman game** (⛄ Snowman): neighbors steal an inflatable snowman from each other, and whoever has it when the game ends wins. Post a photo and the snowman moves on the map, with a clock for this stay, a clock for the whole game, who had it last, a ranking and every move so far. Posts also land in `#snowman-heist`, and the ⛄ button there opens the same form.
- **See the link chart**: who's teaming up, sharing gear, throwing a block party together, matching themes, plus links the app finds on its own (shared features, next door, who's chatting with whom). It's the Contact Hub link chart idea, pointed at houses.

The map is your actual neighborhood (E Shepherd Ave, N Friant Rd, E Audubon Dr and the Clovis Trail): every street, all 361 houses and 382 addresses, drawn from Overture Maps open data. It needs no map service or API key.

## Try it

Open the demo (no database, made-up neighbors, nothing leaves your browser):
`python3 src/build.py demo demo.html`, then open `demo.html`. **You > Reset demo** puts the sample neighbors back.

## Put it online for the neighborhood (about 15 minutes)

### 1. Database (Supabase, free)
1. Create a free account at [supabase.com](https://supabase.com) and a **New project**. Any name, a strong database password, region *West US*.
2. **SQL Editor > New query**, paste all of [`supabase/schema.sql`](supabase/schema.sql), press **Run**. It makes the tables, the access rules, the private photo bucket and live updates. It's safe to run again.
3. **Authentication > URL Configuration**: set **Site URL** to your site's address from step 2 (for example `https://YOUR-GITHUB-NAME.github.io/hallow-coordinator/`) and add the same address under **Redirect URLs**.
4. **Authentication > Email Templates > Magic Link**: add the line `Or type this code: {{ .Token }}`. Neighbors on phones can then type the code if the link opens in a different browser.
5. **Project Settings > API**: copy the **Project URL** and the **anon public** key into `web/config.js` (copy `web/config.example.js`), and set your neighborhood's name there.
6. **GIF search (optional):** make a free account at [developers.giphy.com](https://developers.giphy.com), create an **API** app, and paste its key into `giphyKey` in `web/config.js`. Search is locked to G-rated GIFs. Without a key, people still get the built-in Halloween stickers. (Google shut down the Tenor GIF API in June 2026, so GIPHY is the option.)

### 2. Website
- **GitHub Pages:** repo **Settings > Pages > Source: GitHub Actions**. Every push to `main` builds and publishes `web/`. Pages on a private repo needs GitHub Pro; the repo holds no neighbor data, so making it public is fine.
- **Netlify or Cloudflare Pages:** build command `python3 src/build.py web`, publish folder `web`.

Commit `web/config.js` with the rest. The anon key is designed to be public; the access rules in the database protect the data.

### 3. First sign-in and sharing
Open the site and sign in with your email. **The first person to sign in becomes the owner**, so do it right after setup. Then tap **Share** (top right): **Send a text** opens your messages with the link filled in, **Copy the link** works anywhere, and **QR code flyer** shows a ready-to-print flyer (tap any text on it to reword it; screenshot it on a phone). Everyone shares the same link until it runs out (60 days or 50 people); **Invite settings** makes custom ones and cancels old ones. Anyone with your link or QR can join. Everyone signs in with their email (a link or 6-digit code); no passwords.

## Privacy, security and moderation
**Built into the app and database**
- **Approval:** people who use an invite wait as *pending* and see nothing until the owner or an admin approves them (**You > Waiting for approval**).
- **Invites** expire (1 week to no end date), can be capped (1 to 50 people) and can be cancelled any time (**Invite > Open invites**).
- **Street numbers** live in their own table that only the home's neighbor and admins can read. Others see the house on the map but not the number. "Just my area" saves a blurred circle, never the house.
- **Emails** stay in Supabase's sign-in table; neighbors see names only. No passwords exist to steal (email link or code).
- **Photos** sit in a private bucket, shown through links that expire after a day. They're re-saved in the browser before upload, which strips hidden GPS location.
- **Locked-down page:** a Content Security Policy lets only the app's own script (by fingerprint), `config.js` and the four pinned libraries run, and lets the page talk only to Supabase. Each library has an integrity fingerprint, so a tampered copy from the CDN is refused. Everything people type is shown as plain text.
- **Change log:** every add, change and delete is recorded. Admins see it under **You > Change log** and can undo (deleted photo files can't come back, only their entries).
- **Rules:** everyone agrees to the Rules & privacy page before using the app (**Rules** at the top, **Chat rules** in chat). Edit the wording in `termsHtml()` in `src/views.js`. It's a plain-language community agreement, not reviewed by a lawyer.
- **Moderation:** the owner is the only chat moderator. People can delete their own messages; only the owner can delete anyone's, and only the owner can remove a neighbor (**Remove user** on a message, or **You > Neighbors**). Admins can only approve or decline people waiting to join.
- **Chat filters:** curse words and slurs are masked as they're saved (`f***`). The database does this, so it can't be skipped. Edit the list in `mask_words()` in `supabase/schema.sql` and `BAD` in `src/core.js`. Phone numbers and emails in messages show as "hidden · tap to show".
- **Chat tools:** type `/` for commands (`/emoji`, `/gif pumpkin`, `/sticker`), `:` for emoji (`:ghost`), and `@` to mention someone. The bell at the top shows @mentions and replies to your messages. GIFs are only accepted from GIPHY or the built-in stickers (the database checks this), and the website's security policy only lets the page talk to GIPHY, nothing else.
- **Nickname-only accounts:** on an invite link, neighbors can tap **Join with just a nickname**. No email or phone needed (Supabase "anonymous sign-ins", turned on under Authentication > Sign In / Providers). They still need an invite and approval. The account lives on that one device; they can add an email later under **You** to keep it. A nickname account can never become the owner. The join screen recommends email; the nickname option is a small link with a clear warning, and nickname requests are listed last (tagged) in approvals. Adding an email later clears the tag. Phone numbers are optional, stored in their own table, and visible only to the person, the organizer and admins.
- **Channels:** everyone sees every channel. There are no private channels or direct messages. Neighbors can **Request a channel**; admins create it.
- **Delete my data** (**You > Your privacy**) removes a neighbor's home, address, years, photos, messages, links, sign-ups and sign-in.

- **Snowman game:** the owner sets the start, end and prize (**Snowman > Set up the game**). Any neighbor can post, for their own home or someone else's, and can add earlier steals; the page shows who posted and when. People fix or delete only their own posts, and after the end only the owner can change anything. Homes that share "just my area" stay a blurred circle, and a home that isn't on the app can only be shown as a circle. The link ending in `#i-have-it` opens straight to the form, for pinning in the group text.

**Settings only you can turn on (about 10 minutes)**
1. **Two-factor sign-in** on your Supabase account (Account > Security) and your GitHub account (Settings > Password and authentication). These accounts are the master keys.
2. **Bot protection** for sign-in: Supabase > Authentication > Attack Protection > enable CAPTCHA (Cloudflare Turnstile is free). This needs one more line in the app; ask Claude to wire in your site key.
3. **Rate limits:** Supabase > Authentication > Rate Limits. Keep email sign-ins low (for example 30 an hour).
4. **Custom email sender** (Authentication > SMTP) so sign-in emails come from your own address and aren't capped at a few an hour.
5. **Backups:** free projects have none. Either export now and then (Database > Backups, or `pg_dump`), or Pro ($25/mo) for daily backups.
6. **Never** put the `service_role` key in the website or the repo. The app only needs the `anon` key.
7. Leave **Site URL / Redirect URLs** set to exactly your site's address so sign-in links can't be sent elsewhere.

## Good to know
- Supabase's built-in email sender only sends a few sign-in emails per hour. For a whole neighborhood, add a custom SMTP sender (Authentication > SMTP settings, for example Resend or SendGrid free tiers).
- Free Supabase projects pause after a week with no visits. Press **Restore** in the dashboard; nothing is lost.
- Sign-in by text message instead of email is possible (Supabase Phone auth with Twilio) but costs a little per text.
- The **Street tiles** button on the hosted map lays OpenStreetMap's map under the drawing.

## Files
| Path | What it is |
|---|---|
| `src/app.html`, `src/app.css` | Page shell and styles |
| `src/core.js` | Data layer (demo storage or Supabase), features list, area blurring |
| `src/map.js` | Neighborhood map and the house/area picker (Leaflet) |
| `src/views.js` | Homes list, home details, add/edit wizard, sign-ups, invites, You |
| `src/chat.js` | Chat: channels, threads, emoji, GIFs and stickers, @mentions, notifications |
| `src/graph.js` | Link chart (d3) |
| `src/snowman.js` | Snowman game: posts, timers, ranking, map marker |
| `src/app.js` | Navigation, sign-in, live updates, demo data |
| `src/geo.json` | Streets, houses, addresses and boundary. Rebuild with `tools/make_geo.py` |
| `src/build.py` | `web` builds `web/index.html`; `demo OUT.html` builds a one-file demo |
| `supabase/schema.sql` | Database, access rules, photo bucket |

Map data: Overture Maps Foundation, release 2026-11-18, including OpenStreetMap data (ODbL).
