# portfolio-cms

Personal portfolio site with a self-hosted CMS. The public page renders entirely
from Postgres; `/admin` is the editor that writes to it.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 15, App Router, TypeScript |
| Database | Neon Postgres via `pg` |
| Auth | Stack Auth (`@stackframe/stack`), cookie token store |
| File storage | Vercel Blob, public store `portfolio-assets` (sin1) |
| Styling | Tailwind + the owner's design system in `app/globals.css`, Framer Motion; `studio.css` in the admin |
| Hosting | Vercel project `portfolio-cms`, team Yayasan Insan Prihatin → `suzarilshah.uk` |

## Commands

```sh
npm run dev         # dev server
npm run build       # production build
npm run typecheck   # tsc --noEmit
npm run lint        # eslint (next/core-web-vitals)
npm test            # vitest, tests/**/*.test.{ts,tsx}
npm run test:scripts  # node:test suite for the storage migration script
```

CI (`.github/workflows/ci.yml`) runs all four checks on push to `main` and on
every PR.

## Architecture

### Public page

`app/page.tsx` is a server component cached for five minutes (ISR,
`revalidate = 300`). It reads through `lib/site-data.ts`, builds a
`section_key → React node` map, then renders `renderOrder.map(...)`.

**All public reads go through `lib/site-data.ts`**, so the page, the layout, the
JSON-LD and the agent files cannot disagree. **Every CMS write calls
`publicContentChanged()`** from `lib/publish.ts`, which drops the cached pages in
`PUBLIC_PATHS` and pings IndexNow. A new write route that skips it leaves the
site stale for up to five minutes; a new public page must be added to that list.

Do not read cookies, headers or `searchParams` in the root layout or the page:
that makes the page dynamic again. This is why Stack Auth's provider lives in
`app/handler/layout.tsx` and the admin layout, not at the root.

**Section order and visibility are database-driven, not code-driven.** Adding a
section means adding both a row and an entry in the `SectionComponents` map.

Without `DATABASE_URL` the reads return defaults. In production a failed query
throws on purpose: Next then keeps serving the last good page, where a fallback
would be cached in its place.

Lists that fold ("show all") keep every item in the HTML and use `hidden`, so a
crawler that cannot press the button still reads them.

**Do not add `app/loading.tsx`.** It wraps the public pages too, and Next then
sends "Loading..." with the real page in a hidden block that only JavaScript
reveals. The sign-in and admin screens have their own loading files. A
`loading.tsx` does not wrap the layout beside it, so a hook that suspends in the
admin layout (Stack's `useUser`) needs its own `<Suspense>`.

### Agent and SEO files

| Path | Source |
| --- | --- |
| `/llms.txt`, `/llms-full.txt`, `/faq.md`, `/resume.md` | `lib/agent-document.ts` |
| `/faq` | `lib/faq.ts`, also its FAQPage JSON-LD |
| `/resume.json` | `lib/resume.ts` (JSON Resume) |
| `/resume` | `app/resume/page.tsx` + `lib/resume-view.ts`, the resume for people |
| `/api/resume/download` | the PDF text or the resume file, in return for an email address |
| `/feed.xml` | `lib/blog.ts` + `lib/feed.ts` |
| `/work/<title>-<id>` | `app/work/[slug]/page.tsx`, one page for each project; `lib/projects.ts` makes the address |
| `/opengraph-image` | `app/opengraph-image/route.tsx` + `lib/share-card.tsx`, the share card; its words come from the CMS |
| `/sitemap.xml`, `/robots.txt` | `lib/sitemap.ts` (IndexNow sends the same list after a save), `app/robots.ts` |
| JSON-LD on the page | `components/StructuredData.tsx`, one linked `@graph` |

`/`, `/faq` and `/resume` return markdown to a client that sends
`Accept: text/markdown` (`middleware.ts`). `/resume.md` holds the general resume
only: it must never read `resume.targets`, because the words of a role version
need an email address. All of it is generated from visible CMS content. Do not
hardcode a role, credential or certification: an expired one was once claimed
this way. `siteSummary()` in `lib/summary.ts` writes the description when none is
saved. `activeCertifications()` in `lib/badges.ts` is the filter.

The Google Analytics ID, the Clarity ID, the Google and Bing ownership codes and
the IndexNow key are columns of `site_settings` ("Search engines and analytics"
in Settings). `lib/seo/site-ids.ts` holds their shapes; the env vars in
`.env.example` are the fallback. All five are public values.

**Analytics needs the visitor's yes** (the owner chose the notice, form A).
`app/components/ConsentNotice.tsx` is the cookie notice: a card at the bottom
left, built like the resume hint, with two equal buttons. `analyticsGate()` in
`lib/consent.ts` is the one rule: no answer or "No, thanks" loads nothing;
"Allow" loads Google Analytics and Clarity (`lib/analytics.tsx`), on the live
site only, and on a later visit after the first interaction. Keep these true:

- The answer is in `localStorage`. Do not move it to a cookie or read it on the
  server: the pages would stop being cached.
- The server sends no notice. The layout sets `data-consent` on `<html>` when an
  ID is saved, and CSS then shows "Cookie settings" in the footer.
- The words name only the tools that load (`consentText()`). A new tool that
  sets a cookie goes behind the gate and into those words.
- No notice on `/admin` and `/handler`.
- A change from "Allow" to "No, thanks" must stop the tools in the open page.
  For Clarity that is `clarity('stop')` alone. Do not send it a denied consent
  state: it then starts a new session without cookies, and a stop call does
  not hold (measured on the live site). `forgetCookies()` removes the cookies.

### Public design

**The public design is the owner's own, and it is their identity. Do not replace
it.** A plain "hiring-first" redesign was merged once (PR 36) and the owner had
it reverted: the typing headline, the credential belt, the grid background, the
motion and the Inter + JetBrains Mono pair are what make the site theirs.

- Change the look only as a small step on top of the current design.
- Show each visual change first as an HTML proof, and wait for the owner's yes.
- Security, SEO and stack work must not change how a page looks.

The design system is in `app/globals.css` and `tailwind.config.ts`. `/faq`,
`/work/<slug>` and `/resume` share one quiet sub-page look (back link, display
heading, rules).

**The share card** (`/opengraph-image`, `lib/share-card.tsx`) is the picture that
LinkedIn, X and chat apps show for a link. The owner chose it from an HTML proof:
the home page as a card, with the name, the job, the first credentials, the
second hero button and the profile photo. Keep these true:

- Each word comes from the CMS, and a line with no saved text is left out. The
  hero defaults are not used: a hidden hero claims no credential.
- Each app gets this one card. `twitter:image` once held the saved "OG image"
  (`seo_og_image`, a square logo) while the other apps got the card. That
  setting is not read now; the field in Settings says so.
- **Each public page takes `openGraph` and `twitter` from `shareTags()`**
  (`lib/share-meta.ts`). A page that sets one of them replaces the whole block
  of the layout: the resume and the questions page once lost the size of the
  picture, and X showed the title of the home page for them. A project page
  passes its own picture. `tests/share-tags.test.tsx` holds each page.
- **The address of the picture holds a version** (`/opengraph-image?v=...`,
  `shareVersion()`): a mark of the words, the photo and the drawing. An app
  keeps a picture under its address, and X, Bluesky and Threads give no way to
  refresh one. Add 1 to `CARD_DESIGN` when the drawing changes. The route does
  not read the version, so the picture stays cached. It is a plain route, not
  the `opengraph-image` file of Next, because that file writes its own tag.
- **The lowest 118 px at the left stay empty** (`LABEL_BAND`). X draws the title
  of the page there, and it once covered half of the button. The text column
  ends above the band, and a high name gets a smaller size.
- The renderer (Satori) draws flex boxes only and reads WOFF or TTF, not WOFF2.
  The four font files are in `assets/fonts` (Latin letters only, no arrow), and
  `outputFileTracingIncludes` in `next.config.js` puts them beside the function.
- The photo is fetched by the server: from a host in `lib/images.ts` only, JPEG
  or PNG, 4 MB at most, 4 seconds at most. If not, the card draws with no photo.
- `SHARE_PHOTO_CROP` fits the photo that was saved when the card was made. Set
  it again after a new profile photo.

`tests/share-card.test.tsx` holds these rules and draws the real picture.

**Resume mode** is the owner's idea, built as approved: a "Resume" button in the
navbar (`Navigation.tsx`) opens `/resume`, a page with its own address, not a
switch on the home page. A small hint under the button shows one time for each
browser (`localStorage`, no cookie, added after load). Do not make it a popup,
and do not read a cookie for it: both were considered and refused. The inline
navbar links start at 1024px (`lg`), because seven links and the button do not
fit below that; under 360px the button is only in the phone menu.

The text under the name on `/resume` is `about.resume_summary` ("Resume summary"
in the About editor), read by `resumeSummary()` in `lib/resume-view.ts` for the
page and for `/resume.json`. Never saved: the biography shows. Saved empty: no
summary shows. The home page does not use this field.

**The PDF of `/resume` is not the screen page.** "Save as PDF" prints
`app/resume/AtsResume.tsx`: one column, standard headings, Arial, no icons, the
addresses written out, so an applicant tracking system (ATS) reads each word in
order. `PrintButton.tsx` adds it to the page and sets `data-ats-print`; `.ats-resume` in `globals.css` shows it on paper only. Keep it
plain: no table, no columns, no picture, no text in a header or footer.

**The PDF needs an email address, and the server enforces it** (the owner's rule).
`POST /api/resume/download` checks the address (`lib/email.ts`: the form, then
whether the domain takes mail), saves it in `resume_downloads`, and only then
sends the text of one version. So nothing public may hold what it gives: `/resume`
gets the ids and names of the versions only, `/` drops them, and `getSettings()` replaces
`resume_url` with `has_resume_file`. Ctrl+P without an address prints a short
note. `RESUME_EMAIL_NOTICE` tells the visitor what the address is for; keep it
true. The words of the resume stay public on `/resume` and in `/resume.json`.

`about.resume_targets` ("Resume versions" in the About editor) holds one version
for each role the owner applies for. With versions saved, the button first asks
which role the PDF is for. A version gives the headline, the summary, the skills,
and the points of each job in the words of that role. It also chooses which jobs,
certifications, projects, talks, publications, awards and links show.
`tailorResume()` in `lib/resume-tailor.ts` makes the finished PDF data; the
server sends only that. A version cannot add a fact: job titles and dates, and
each item it names, are looked up in the CMS content, and a name that is not
there gives nothing (`tests/resume-pdf.test.tsx`). For a choice, "not set" means
the same as the general PDF, and an empty list leaves the section out. The points
are free text, so the owner approves them. Do not write role texts in code, and
do not promise a score.

**The role filter on `/resume`** (`app/resume/RoleFilter.tsx`) hides what a
version leaves out. `roleFilter()` gives the page role ids only: the words of a
version must never be in its HTML, because the PDF needs an email address. Each
item stays in the HTML with `hidden`. The role is in the address
(`/resume?role=<id>`), and only the browser reads it, so the page stays cached.

Components live in these directories, and the split is load-bearing for imports:

- `app/components/` — page sections (Hero, About, Experience, …)
- `components/` — reusable widgets (`ProjectsShowcase`, `SkillsMatrix`,
  `StructuredData`, backgrounds)

### Admin ("Workbench")

`/admin` is a light editing surface with a dark navigation rail, scoped
entirely by the `.studio` class in `app/admin/studio.css`. Nothing in that file
may leak into the public page. Its accent reuses `--p-*` from `globals.css`, so the CMS
wears whatever accent the site is currently set to.

The organising idea is **the page is the nav**: `app/admin/layout.tsx` reads
`content_sections` and renders the live page's render order down the sidebar,
with visibility and last-edited state. Reading the nav top to bottom is reading
the site top to bottom.

`app/admin/sections.ts` is the single registry mapping a `content_sections` row
to the screen that edits it. It must stay in sync with `SectionComponents` in
`app/page.tsx` — a key in one and not the other is a dead end, which is exactly
how a Blog editor once wrote a section nothing rendered. The dashboard and the
order screen both surface that mismatch as a "No editor" state rather than
failing silently.

A CMS screen has one name. `SECTION_EDITORS` and `CONFIG_PAGES` in
`app/admin/sections.ts` hold the names; the menu, the heading and the browser
tab read them. Each screen sets its tab title with `adminTitle()`: a server
page exports `metadata`, and a client page gets a `layout.tsx` beside it that
does. `tests/admin-pages.test.tsx` fails if a screen has none.

Keyboard focus shows as one ring, set at the end of `studio.css`. Do not use
`transition-all` in the admin: it animates the ring.

Build editor UI from `app/admin/components/ui.tsx` (`Panel`, `Field`, `Button`,
`Toggle`, `TagInput`, `Pill`, `SaveBar`). House rules: one accent, hairline
borders, 4px radii, mono for labels and counts, no gradients, no backdrop blur,
no coloured shadows. Depth comes from surface steps, not glow.

Most section screens are a thin `renderForm` passed to
`app/admin/components/SectionEditor.tsx`, which owns loading, dirty tracking,
save, errors, visibility and history. **It checks `res.ok`** — an earlier
version reported "published successfully" on rejected writes. Anything
rendering a save button should use `SaveBar` so unsaved state is never a guess.

**A screen that holds unsaved work calls `useUnsavedWarning(dirty)`**
(`app/admin/components/unsaved.ts`). It asks before a reload, a closed tab and a
click on a link to another screen; Next changes the page with no reload, so the
browser alone does not ask for a link. A button that puts other content in the
same form (the project buttons "Edit", "Add" and "Cancel", a tab that closes an
editor) asks with `discardAllowed(dirty)`. Do not add a second `beforeunload`
listener. Not covered: the Back button of the browser, and sign-out.

**A save carries the mark of the version it started from** (`lib/revision.ts`).
Two tabs can hold the same screen, and the second save once went over the first
with no word. `GET` gives `revision`, the editor sends it back as
`base_revision`, and the route writes only when the mark is still the current
one: the test and the write are one SQL statement. If not, the answer is 409
with `code: 'conflict'` and the current mark, nothing is written, and the cache
is left alone. `SaveBar` then shows "Load saved version" and "Publish my
version" in place of "Publish" (`conflict` prop); the second one sends the mark
from the 409, so a third save in between is found too. Keep these true:

- For a section the mark is `md5(content::text)`: of the content alone. The
  order screen and the visibility switch also write that row, and they must not
  stop a save of the text. For the settings it is the md5 of the whole row.
- A request with no `base_revision` saves as before. A tab that was open during
  a deploy sends none. `null` means "this section had no row".
- The mark is not content. `SettingsForm` keeps it out of the form state, or it
  would be sent back as a setting and would count as unsaved work.
- The settings and the mark go together. An upload in Settings saves the form
  when the file is stored, seconds after it started. It must save the form of
  that moment (`uploadIntoSettings` reads `latest.current`), not the form of the
  render in which it started: that once put an old form over newer settings with
  the mark of the newer ones. `setSettings` in `SettingsForm` changes the ref
  and the state in one step; do not call `setState` there directly.
- Not covered: the project form, the badge screen and the order screen.

`tests/two-tabs.test.tsx` and `tests/settings-upload.test.ts` hold the rule.

### Data access

Two clients against the same database, by design:

- `lib/db.ts` — plain global `pg.Pool`, used by `lib/site-data.ts` and the admin
  server components
- `lib/security/database.ts` — `secureDb` singleton used by **all** API routes.
  `validateQuery` rejects a blocklist of dangerous patterns and requires
  placeholders on any query with a `WHERE`/`VALUES`/`SET` clause. Note it also
  rejects SQL comments (`--`, `/* */`), so don't put them in query strings.

### Content versioning

Section saves double-write to `content_history`; project saves double-write to
`project_history`. `app/api/cms/history` and `app/api/cms/projects/history`
serve and restore those revisions.

**One statement writes a section and its history record** (`withHistory` in
`app/api/cms/sections/route.ts`), so the two are saved or none of them is. The
history record was a second query once. When it failed, the content was live but
the answer was an error with no new mark, and the next try of the owner was
refused as the save of another tab. Do not add a query after the write: the
answer must not be an error for content that is saved.

### Uploads

`lib/storage-policy.ts` is the single allowlist (path regex, content type, size
cap), imported by both the browser (`lib/upload-client.ts`) and the server
(`app/api/upload/route.ts`). The server authenticates the admin, then issues a
short-lived scoped Blob client token; bytes go browser → Blob directly, which
dodges the Vercel function body limit. The read-write token never reaches the
browser. Project thumbnails cap at 5MB, settings files at 15MB.

## Security model

Read this before touching anything under `lib/security/`.

- **`requireAdmin`, not `requireAuth`.** Every CMS write route passes
  `{ requireAdmin: true, requireCSRF: true }` to `createSecureAPIHandler`.
  `requireAdmin` implies `requireAuth` and additionally calls `isAdminUser` in
  `lib/security/admin.ts`. A signed-in Stack Auth account is *not* sufficient:
  being authenticated and being the owner are different questions.
- **`isAdminUser` is the only admin test.** A pinned Stack user id
  (`ADMIN_USER_IDS`) always counts. A listed address (`ADMIN_EMAILS`) counts
  only when `primaryEmailVerified` is true: anyone can sign up, and an address
  alone is not proof. Do not test the address by itself anywhere.
- **A layout does not guard its pages.** `app/admin/layout.tsx` shows the
  refusal, but a server file under `app/admin` that reads the database calls
  `getAdminSession()` (`lib/security/session.ts`) itself.
  `tests/api-access.test.ts` fails if one does not.
- **Reads are private too.** CMS `GET` routes pass `{ requireAdmin: true }`: they
  return drafts, revisions and hidden sections. There is no exception. Public
  pages read through `lib/site-data.ts`. `tests/api-access.test.ts` fails if a
  new one is left open.
- **A redirect target from the address bar goes through `safeRedirectPath`**
  (`lib/security/redirect.ts`). `router.push` runs a `javascript:` URL. The
  check is on the path that comes out, because the parser removes dot parts:
  `/.//evil.test` becomes `//evil.test`, which is another site.
- **`sanitizeHtml` removes pasted markup and must not change ordinary text.**
  React, `serializeJsonLd` and the agent files escape what they print; that is
  the defence against script injection. `tests/text-cleaning.test.ts` holds the
  texts that the old version damaged.
- **An editor must not show a form after a failed load.** The form would hold
  defaults, and one save would put them over the live content. `SectionEditor`
  and `SettingsForm` close the form and offer "Try again".
- **Opening a CMS page must not write.** A write calls `publicContentChanged()`,
  which drops the public cache and notifies IndexNow.
- **CSP** is in `lib/security/headers.ts`. Only `/admin` and `/handler` get
  `unsafe-eval`, because Stack Auth stops without it. Never give it to a public page.
  Only `/admin` gets `https://vercel.com/api/blob/` in `connect-src`: the browser
  client of `@vercel/blob` sends each file there. Keep the "/" at the end, and
  do not allow all of `vercel.com`. `tests/security-headers.test.ts` reads the
  address from the installed package.
- **CORS** echoes one listed origin, or sends nothing. See `addCORSHeaders`.
- **Allowlist config.** `ADMIN_USER_IDS` and `ADMIN_EMAILS`, comma-separated.
  Unset falls back to `OWNER_USER_ID` and `OWNER_EMAIL`, so a missing variable
  locks the CMS down rather than opening it.
- **CSRF** is `isSameOrigin` in `lib/security/csrf.ts`: exact `URL.host` match
  against the `host` header, origin falling back to referer. No header a browser
  lets a page set may bypass it.
- **Rate limiting** happens in exactly one place per request. The edge
  `middleware.ts` applies the global budget to every `/api/` path via
  `shouldRateLimit`; `SecurityMiddleware` only runs a limiter when a route sets
  an explicit `rateLimit` override. Checking both would burn two slots per
  request. Limiters are cached by config in `getRateLimiter` — constructing one
  per request resets its counters and the cap never trips. The key is the client
  address only; never add a header the client controls.

Input validation is `lib/security/validation.ts` (`SecurityValidator`). Adding a
field to a section or project means adding it there too, or the write is
silently dropped from the sanitized payload. Closed sets — the Skills section's
`icon` and `color`, for instance — are validated against the same lists the
renderer looks up, and fall back rather than erroring.

**Empty is not the same as unset.** A default is for a field that was never
saved. An empty list or text means that the owner cleared it, so the page leaves
that block out (`??`, not `||` or `.length`). A field in an editor must change the
page: `tests/cms-fields.test.tsx` covers the ones that once did not.

- **What can be emptied:** each list, each link, and each body text (strapline,
  paragraph, introduction, eyebrow, biography). `validateSectionContent` keeps
  `''` and `[]` for these. `tests/empty-stays-empty.test.tsx` holds the rule.
- **What always shows:** a heading (hero headline, section title, the About and
  Skills headings) and the two hero buttons. An empty one takes its start value;
  the Hero editor says so. A section with no heading is a broken section.
- **One set of start values for each section**, exported from the public
  component (`DEFAULT_HERO`, `DEFAULT_CONTACT`, `DEFAULT_PUBLICATIONS`,
  `DEFAULT_SKILLS`, `DEFAULT_ABOUT`). The editor starts its form from them. An
  editor that starts a field empty clears that field on the first save, because
  the page showed the start value for it.
- **JSON-LD claims nothing from the code.** `StructuredData` prints saved
  credentials only, and leaves out a job title, an employer or a place that the
  owner emptied in Settings.
- The resume and the agent files keep `PERSON.email` when the contact address is
  empty: a resume needs an address. This is on purpose.

**Over a limit is an error, never a cut.** A text, a list or a URL that is too
long gives a 400 that names the field, its limit and its length ("Work
experience 2, description must have max 1000 characters (now 1204)"). The server
once cut it and answered "saved": the editor shows what it sent, so the loss
showed only after the next load, and the saved SEO keywords ended in the middle
of a word. Use `limitedText`, `limitedFields`, `limitedList` and `limitedWords`
in `SecurityValidator`, and `text()` in the settings route. Do not shorten what
the owner wrote with `substring` or `slice`. `tests/long-text.test.ts` holds each
field with its limit; a new field with a limit goes in that table. The start
values of the editors must pass the limits, and that file tests it.

**A text over its limit is not cleaned.** Count first, and call `sanitizeHtml`
only for a text that passes. The cleaner starts again at each "<", so its time
grows with the square of the length: 128 KB took 3.6 seconds. An error for an
entry of a word list shows the start of the entry and its length.

## Conventions

- API routes are always wrapped in `createSecureAPIHandler`. Don't export a bare
  handler — it would skip rate limiting, CSRF and authorization.
- Tests go in `tests/` as `*.test.ts` or `*.test.tsx` (vitest). The `scripts/` suite uses
  `node:test` and has its own runner; `vitest.config.mts` scopes `include` to keep
  them apart.
- Public images from the CMS use `components/CmsImage.tsx`. It optimises known
  hosts and falls back to `<img>` for others, since `next/image` throws on them.
  A new host goes in both `lib/images.ts` and `next.config.js`.
- The hero and navbar enter with CSS keyframes, not Framer Motion. The hero text
  is the LCP element, and a scripted entrance hides it until hydration.
- A client component on a public page does not read the clock when it draws
  (`new Date()`, `Date.now()`). It is drawn on the server in UTC and again in
  the browser in the time of the visitor. When the two give different text,
  React gives error 418 and draws the text again. The footer once wrote the
  year from the clock, and each public page gave that error for some hours at
  each new year. The server page calls `copyrightYear()` (`lib/dates.ts`) and
  gives the year to `Footer`. `tests/footer-year.test.tsx` tests the footer and
  its four pages only: no test finds a clock in another client component.
- `<img>` in `/admin` is deliberate; those lint warnings are expected.
- `app/error.tsx`, `app/not-found.tsx` and `OfflineIndicator` load with every
  page. Keep Framer Motion (39 KB) out of them: their animated screens
  (`ErrorScreen`, `NotFoundScreen`, `OfflineToast`) load only when they show.
  `tests/reach.test.tsx` fails if one imports it again.

## Reference docs

- `DEPLOYMENT.md` — Vercel deploy and environment setup
- `SECURITY_GUIDE.md` — threat model notes
- `SEO_IMPLEMENTATION_GUIDE.md` — metadata, sitemap, structured data
- `docs/storage-migration.md` — the Appwrite → Vercel Blob migration and its tooling
