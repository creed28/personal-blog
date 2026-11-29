## Getting Started

First, install all the packages:

```bash
npm install
```

Then run the development server:

```bash
npm run dev
```

This starts Vite on [http://localhost:3000](http://localhost:3000).

## Stack

- [React 19](https://react.dev/) - Library for building user interfaces.
- [Vite](https://vite.dev/) - Fast dev server and bundler.
- [TanStack Router](https://tanstack.com/router) - Type-safe, file-based routing with automatic code-splitting.
- [TanStack Query](https://tanstack.com/query) - Async state management (contact form, comments).
- [Neon](https://neon.tech/) - Serverless Postgres for post comments, via Vercel Functions.
- [TypeScript](https://www.typescriptlang.org/) - Strongly typed programming language that builds on JavaScript.
- [Tailwind CSS v4](https://tailwindcss.com/) - Utility-first CSS framework.
- [Shadcn UI](https://ui.shadcn.com/) / [Radix UI](https://www.radix-ui.com/) - Accessible component primitives.
- [Motion](https://motion.dev/) - Animation library for React.
- [Three.js](https://threejs.org/) - WebGL 3D library, for the desk scene.
- [unified](https://unifiedjs.com/) (remark / rehype) - Markdown to HTML at build time.
- [Shiki](https://shiki.style/) - Syntax highlighting.
- [Tailwind Typography](https://github.com/tailwindlabs/tailwindcss-typography) - Article styles.

## Writing posts

Posts are markdown files in `content/posts/`. Give each post its own folder; the
folder name becomes the URL (`content/posts/hello-world/index.md` → `/posts/hello-world`).
A single `content/posts/<slug>.md` file also works.

```md
---
title: My post # required
date: 2026-11-14 # required, YYYY-MM-DD
description: Shown in the post list and meta tags
cover: ./cover.jpg # optional, relative to this file
tags: [books, fitness]
private: true # optional, default false: hidden from the live site (see below)
---

Regular **markdown** (GitHub-flavoured: tables, task lists, footnotes) and raw HTML.

![Alt text](./photo.jpg)
```

- **Images:** put them next to `index.md` and use a relative path. They are bundled
  and fingerprinted by Vite and get `width`/`height` + lazy loading automatically.
  Absolute paths (`/assets/...`) point at `public/`.
- **Code blocks** are syntax-highlighted at build time (Shiki, light + dark themes).

### Private posts

The whole `content/` folder is git-ignored: no post, public or private, is ever
committed, so deleting a post here really deletes its source. Posts reach Vercel
only as compiled HTML inside the build (see [Deployment](#deployment-vercel)).

| Where the post lives               | Live site | Git / GitHub | Vercel                  |
| ---------------------------------- | --------- | ------------ | ----------------------- |
| `content/posts/`                   | shown     | never        | compiled into the build |
| `content/posts/` + `private: true` | hidden    | never        | left out of the build   |
| `content/private/`                 | hidden    | never        | left out of the build   |

Private posts show up in `npm run dev` with a "private" badge. To publish one,
move its folder to `content/posts/` (or drop `private: true`).

**Back up `content/` yourself** (an external drive, iCloud, an encrypted
archive): this machine holds the only copy.

Markdown is compiled to HTML at build time by [`plugins/markdown.ts`](plugins/markdown.ts),
so no markdown parser is shipped to the browser.

## Comments

Each post has a comment section backed by a [Neon](https://neon.tech/) Postgres
database. Comments are served by a Vercel Function in
[`api/comments.ts`](api/comments.ts) (`GET` lists them newest first, paginated;
`POST` adds one).

### Setup

1. Create a Neon project and copy its **pooled** connection string.
2. Create the table by running [`db/schema.sql`](db/schema.sql) in the Neon SQL
   editor (or `psql "$DATABASE_URL" -f db/schema.sql`). It is safe to run again.
3. Copy `.env.example` to `.env` and fill it in:

   | Variable       | Description                                                      |
   | -------------- | ---------------------------------------------------------------- |
   | `DATABASE_URL` | Neon pooled connection string                                    |
   | `IP_HASH_SALT` | Random string for hashing commenter IPs (`openssl rand -hex 32`) |

4. Add the same two variables to the Vercel project (**Settings → Environment
   Variables**, Production). `npm run deploy` pulls them in with `vercel pull`.

In `npm run dev`, [`plugins/api-dev.ts`](plugins/api-dev.ts) serves the `api/`
functions from Vite, so comments work locally without `vercel dev`. It re-reads
`.env` on every request, so edits apply without a restart. Files and folders
starting with `_` (like `api/_lib/`) are helpers, not routes, same as on Vercel.

### How it works

- Commenters give an email and a comment (up to 2000 characters). The full
  email is stored but only shown masked (`j***@example.com`).
- **Spam:** a hidden honeypot field silently drops bot submissions, and each IP
  can post at most 5 comments per 10 minutes. IPs are stored only as salted
  SHA-256 hashes.
- **Moderation:** there is no admin UI. To hide a comment, set its `hidden`
  flag in the Neon SQL editor:

  ```sql
  update comments set hidden = true where id = 123;
  ```

  Comments are keyed by post slug, so renaming a post's folder detaches its
  comments (update `post_slug` to move them).

## Deployment (Vercel)

Posts aren't in the repo, so Vercel can't build the site from GitHub. Build it
on this machine and upload only the result:

```bash
npm i -g vercel   # once
vercel link       # once: connect this folder to the Vercel project
npm run deploy    # pull settings → build locally → upload .vercel/output
```

`vercel deploy --prebuilt` uploads only the built files. Your markdown never
leaves this machine. `vercel.json` turns off deploys on git push
(`git.deploymentEnabled: false`), so a push can't replace the live site with
one that has no posts.

**Removing a post:** delete its folder, then run `npm run deploy`. Older Vercel
deployments keep their own URLs (`<project>-<hash>.vercel.app`) and still contain
the post, so delete them under **Deployments** in the Vercel dashboard, or with
`vercel rm <url>`.

Only the build is served. Markdown sources are never reachable from the site, and
private posts are never built into it. To check locally:

```bash
npm run build   # type-checks and builds the static site into dist/
npm run preview # serves dist/ on http://localhost:3000
```

Because `dist/` is plain static files, Netlify, Cloudflare Pages or GitHub Pages
work just as well. Each route is a prerendered `.html` file (served without the
extension), and unknown paths should get `404.html` with a 404 status. Comments
need the `api/` functions, though, so on another host they'd have to be ported
to its serverless functions.

## SEO

`npm run build` prerenders every page ([`scripts/prerender.ts`](scripts/prerender.ts)
renders [`src/entry-server.tsx`](src/entry-server.tsx) for each route), so
crawlers and link previews get the full content and meta tags without running
JavaScript. The build also writes `sitemap.xml`, `robots.txt`, `rss.xml` and
`404.html`.

- The site URL, name and description live in [`src/lib/site.ts`](src/lib/site.ts).
  Update `SITE_URL` if the domain changes.
- Each route sets its title, description, canonical URL, Open Graph tags and
  JSON-LD through `seo()` in [`src/lib/seo.ts`](src/lib/seo.ts).
- Give every post a `description` (about 150 characters) and, for link
  previews, a JPG/PNG `cover` around 1200×630. SVG covers aren't shown by
  social sites. Without a description, the start of the post is used.

### Other scripts

| Script              | Description                       |
| ------------------- | --------------------------------- |
| `npm run typecheck` | Type-check the app and the config |
| `npm run lint`      | Lint with ESLint                  |
| `npm run format`    | Format with Prettier              |

## Project structure

```
content/posts/     Blog posts (markdown + images), git-ignored, local only
content/private/   Private posts, git-ignored (dev only)
api/               Vercel Functions (comments API); _lib/ holds shared helpers
db/                Database schema (Neon Postgres)
plugins/           Vite plugins: markdown compiler, dev server for api/
scripts/           Build-time prerender (static HTML, sitemap, RSS)
src/
  routes/          File-based routes (TanStack Router); routeTree.gen.ts is generated
  components/      App components (ui/ holds shadcn-style primitives)
  providers/       Theme provider
  lib/             Posts API, query client, utilities
  styles/          Tailwind v4 stylesheet
```
