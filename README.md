# UP Jansamvad News — यूपी जनसंवाद न्यूज़

A complete Hindi news portal with an **Admin panel**, **Reporter panel** and **User panel**, built from the SRS (`final UPjansamvadnews.pdf`).

| Part | Tech |
|---|---|
| `backend/` | Node.js, Express 4, MongoDB (Mongoose), JWT (httpOnly cookie), Multer + Sharp, PDFKit, Nodemailer |
| `frontend/` | React 19, Vite, Tailwind CSS 4, React Router, TipTap editor |

All uploads (photos, banners, documents) are stored **inside MongoDB (GridFS)**, so the only service you need is a MongoDB database.

---

## 1. Requirements

- Node.js 20 or newer
- A MongoDB database — the free **MongoDB Atlas** tier works (https://www.mongodb.com/atlas), or MongoDB installed locally

## 2. Set up the backend `.env`

```bash
cd backend
cp .env.example .env
```

Open `backend/.env` and fill in:

| Variable | What to put |
|---|---|
| `MONGO_URI` | Your connection string. Atlas: *Database → Connect → Drivers*, e.g. `mongodb+srv://USER:PASSWORD@cluster0.xxxx.mongodb.net/upjansamvad?retryWrites=true&w=majority`. In Atlas → *Network Access*, allow your server's IP (or `0.0.0.0/0`). |
| `JWT_SECRET` | A long random string: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| *(no admin login here)* | Administrator accounts are stored in the database with a bcrypt-hashed password. Create the first one with `npm run admin -- create` (see below). |
| `CLIENT_URL` | Website address(es) allowed to call the API. Local: `http://localhost:5173`. Live: `https://yourdomain.com` |
| `SITE_URL` | Public website address — used in emails, ID-card QR codes, sitemap and share links. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Email for password reset and approvals. Gmail: `smtp.gmail.com`, port `587`, your Gmail address and a Google **App Password** (Google Account → Security → 2-Step Verification → App passwords). Leave `SMTP_HOST` empty during development and emails print in the backend console. |
| `COOKIE_SECURE`, `COOKIE_SAMESITE` | Keep `false` / `lax` locally. On HTTPS set `COOKIE_SECURE=true`. If the frontend and API are on **different domains**, use `COOKIE_SAMESITE=none` and `COOKIE_SECURE=true`. |
| `SERVE_FRONTEND` | `true` in production when one server serves both website and API (recommended). |
| `TRUST_PROXY` | `1` when running behind Render/Railway/Nginx. |

The frontend needs **no** `.env` unless the API is on a different domain (then set `VITE_API_URL=https://api.yourdomain.com` in `frontend/.env` before building).

## 3. Run locally

```bash
# from the project root
npm run install:all

# terminal 1 – API on http://localhost:5050
npm run dev:backend

# terminal 2 – website on http://localhost:5173
npm run dev:frontend
```

Open http://localhost:5173 and log in at `/login` with your administrator account.

### Administrator accounts (stored in the database)

Run these in `backend/`. You are asked for anything you don't pass, and passwords are typed hidden:

| Command | What it does |
|---|---|
| `npm run admin -- list` | Show all administrators |
| `npm run admin -- create` | Create an administrator (name, email, password) |
| `npm run admin -- password --email you@example.com` | Set a new password and sign out that admin's sessions |
| `npm run admin -- email --email old@example.com --new new@example.com` | Change an admin's login email |

Admins can also be added from **Admin panel → Administrators**, and anyone can change their own password under **Profile**. On a hosted server (e.g. Render), run these from the service's Shell tab.
On first start the 11 SRS categories (plus Aligarh & Atrauli sub-categories) and default settings are created.

> macOS: port 5000 is used by AirPlay, so the API uses **5050**.

### Demo content (optional)

```bash
npm run seed:demo        # adds 22 sample Hindi stories, a demo reporter, a poll and a notice
npm run seed:demo:clear  # removes all of it — run this before going live
```
Demo logins: reporter `demo.reporter@example.com / Reporter@123`, user `demo.user@example.com / User@1234`.

## 3a. Development vs production settings

| File | Used by | Database |
|---|---|---|
| `backend/.env` | `npm run dev`, `npm run admin`, seed scripts | `upjansamvad_dev` |
| `backend/.env.production` | `npm start`, `npm run admin:prod`, Vercel | `upjansamvad` |

In production the app reads `.env` and then `.env.production` on top of it. Values set in the hosting panel always win. Both files are in `.gitignore`.

## 3b. Deploy on Vercel (upjansamvadnews.in)

1. Push the project to GitHub. `.env` files are ignored, so no passwords are uploaded.
2. On vercel.com, click **Add New → Project** and import the repo. Leave **Root Directory** as the project root; `vercel.json` already sets the install command, build command and routing.
3. Go to **Settings → Environment Variables → Import .env**, paste the whole of `backend/.env.production`, and select **Production**.
4. Deploy. Then go to **Settings → Domains**, add `upjansamvadnews.in` and `www.upjansamvadnews.in`, and set the DNS records Vercel shows at your domain registrar.
5. In MongoDB Atlas, go to **Network Access** and add `0.0.0.0/0`. Vercel has no fixed IP; the database password still protects it.
6. Create the live admin from your computer: `cd backend && npm run admin:prod -- create --name "Veeresh Kumar" --email admin@upjansamvadnews.in`. You type the password hidden.

How it runs on Vercel:
- The API runs as one serverless function (`api/index.js`), and the React site is served as static files.
- Scheduled stories go live and polls close on the first visit after their time.
- Uploads are limited to 4 MB per request, and photos are resized in the browser before upload.

## 3b-2. Image and file uploads (Cloudinary)

When `CLOUDINARY_URL` is set (in `backend/.env`, `backend/.env.production` and Vercel's Environment Variables), every upload goes to Cloudinary:

| Upload | Cloudinary folder | Access |
|---|---|---|
| Story photos, gallery, ads, popups, logo, signature, stamp | `upjansamvad/image`, `upjansamvad/ad` … | Public CDN link (`https://res.cloudinary.com/...`) |
| Reporter photos, profile pictures | `upjansamvad/reporter-photo`, `upjansamvad/avatar` | Public CDN link |
| Notice attachments (PDF / image) | `upjansamvad/attachment` | Anyone with the link. PDFs open through `/api/media/c/…`, which gives a signed link (Cloudinary blocks direct public PDF links on free plans) |
| Reporter ID documents (Aadhaar, PAN …) | `upjansamvad/reporter-document` | **Private.** Opened through `/api/media/c/…`, which checks the login (admin or the reporter) and gives a link that expires after 10 minutes |

- Uploads retry once automatically if the connection to Cloudinary drops.
- Images are still resized and converted to WebP before upload, so they use little Cloudinary storage and bandwidth.
- Without Cloudinary keys (e.g. local development), uploads are stored in MongoDB (GridFS) as before.
- Files uploaded earlier keep working, because old `/api/media/<id>` links are still served.

## 3c. Speed as the site grows

- **Indexes:** every public page, search and admin list is backed by an index matched to its query, so a page reads only the stories it shows. Tested with 60,000 stories: listing queries dropped from 60,000 documents read to about 14 (15–56× faster), and stay flat as data grows.
- **Search** uses a full-text index (Hindi and English). When no whole word matches, it falls back to part-of-word matching on the last year's headlines.
- **Caching:** public API responses carry CDN cache headers (home 30 s, story 60 s, categories 2 min, district counts 5 min, images 1 year). Each server instance also keeps a short in-memory copy, which is cleared as soon as anything is changed in the admin or reporter panel. The browser reuses website data for 30 s while visitors move between pages.
- **Story views** are counted by a separate request (`POST /api/public/articles/:slug/view`), so story pages can be cached.
- **Notifications** don't store a list of readers on site-wide notices. Expired notifications are deleted automatically.
- **Server region:** `vercel.json` runs the API in Mumbai (`bom1`), the same region as the MongoDB Atlas cluster. If you move the database to another region, change this to match.
- **Database upgrades** run once per version (`DB_VERSION` in `backend/src/scripts/bootstrap.js`), not on every start. Bump the number when you add or change an index. To rebuild indexes by hand: `npm run db:indexes` (development) or `npm run db:indexes:prod`.

## 4. Go live (single server — simplest)

```bash
npm run install:all
npm run build                    # builds frontend/dist
# in backend/.env: NODE_ENV=production, SERVE_FRONTEND=true, COOKIE_SECURE=true,
#                  SITE_URL / CLIENT_URL = https://yourdomain.com, TRUST_PROXY=1
npm start
```

Works on any Node host (Render, Railway, a VPS with PM2 + Nginx, Hostinger VPS…). The server serves the website, the API, `/sitemap.xml`, `/robots.txt`, and injects article title/description/image into the page so WhatsApp/Facebook/X previews show the story.

**Render example:** New Web Service → root directory = project root → Build command `npm run install:all && npm run build` → Start command `npm start` → add the `.env` values as environment variables.

**Backups:** use Atlas scheduled backups, or `mongodump --uri "$MONGO_URI" --out backup-$(date +%F)` (this includes all uploaded files, since they are in GridFS).

## 5. First steps after launch

1. **Settings → Website & contact**: check address, phone, email, social links.
2. **Settings → ID card & letter**: upload the signature and stamp (transparent PNG), check signatory names and the joining-letter wording.
3. **Categories**: rename/reorder as needed.
4. **Reporters**: approve registrations → generate ID card + joining letter.
5. **Ads & banners / Popups / Polls**: add your creatives.

## 5a. Hindi and English websites

The site runs two editions, the way Zee News (zeenews.india.com/hindi and the English site) and Aaj Tak / India Today do it:

| | Hindi (main) | English |
|---|---|---|
| Home | `/` | `/en` |
| Story | `/news/<slug>` | `/en/news/<slug>` |
| Section | `/category/crime` | `/en/category/crime` |

- **The URL decides the language.** Every page has one shareable, indexable address. Search engines get `hreflang` links between the two editions, and the sitemap lists both.
- **The interface switches with the edition.** Menus, buttons, dates ("2 घंटे पहले" or "2 hrs ago"), district and category names all change.
- **Each story belongs to one edition.** When writing, a reporter or admin picks *Language of this story: हिन्दी / English*. Hindi stories appear only on the Hindi site and English stories only on the English site. Stories are written separately rather than machine-translated, the same as on big news sites.
- **The हिन्दी | English switch** sits in the top strip and in the mobile menu. On a story page it goes to the other edition's home page, because the story itself exists in one language. On every other page it goes to the same page in the other language.
- **Polls, popups and website notices** have a *Show on* option: both websites, Hindi only, or English only.
- **Admin settings:** English tagline, About text and SEO title/description are under Settings. *Settings → Website & contact → Languages* turns the English website off for a Hindi-only site; `/en` links then redirect to Hindi.
- **Admin article list and reports** can be filtered by language. The CSV export has a Language column.
- **Panels stay the same for both editions.** The admin panel is in English; the reporter panel labels are bilingual.
- **Existing stories** saved before this change are treated as Hindi automatically.

## 6. Decisions taken for the SRS "Client Clarification Register"

All of these can be changed from **Admin → Settings** or per reporter:

| # | Question | Implemented default |
|---|---|---|
| 1 | Reporter registration | Both: public form (pending approval) **and** admin-created accounts |
| 2 | Reporter login ID | Email, mobile **or** Reporter ID (`UPJ-2026-0001`) + password |
| 3–4 | Approval / direct publishing | Approval by default; admin can grant *direct publishing* per reporter |
| 5 | Edit published articles | Off by default; per-reporter permission; edits go back for re-approval (setting) |
| 6 | User registration | Email and/or mobile + password (no OTP/SMS provider needed) |
| 7 | Who can vote | Visitors (one vote per browser/device) or *login required* — per poll and globally |
| 8 | Result visibility | Per poll: always / after voting / after closing |
| 9 | Notifications | Website bell + emails for account events |
| 10 | Notice audience | All reporters, selected districts, or selected reporters |
| 11 | ID card | CR80 (54×85.6 mm) print-ready PDF, front + back, 12-month validity, QR code → public verification page |
| 12 | Letter numbering | `UPJSN/2026/0001`; wording, terms and signatory editable |
| 13–14 | Banner slots / popup frequency | 6 positions, desktop/mobile variants, schedule, click & view counts / every load, once per visit, once per day, once |
| 15 | Language | Hindi public website, English admin panel, bilingual reporter panel |

## 7. Security summary

bcrypt password hashing · httpOnly JWT cookie with server-side session revocation · role checks on every API route · rate limiting on login/registration/comments/votes · CSRF origin check + SameSite cookies · HTML sanitising of article content (XSS) · NoSQL-injection filter · file-type checks by file signature, size limits, images re-encoded · private reporter documents · masked phone/email in admin lists · Helmet security headers · audit log of admin actions.
