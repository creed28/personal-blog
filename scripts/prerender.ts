import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

type PostMeta = {
  slug: string;
  title: string;
  date: string;
  description?: string;
  cover?: string;
  tags: string[];
};

type ServerEntry = {
  render: (
    url: string
  ) => Promise<{ html: string; head: string; notFound: boolean }>;
  posts: PostMeta[];
  SITE_URL: string;
  SITE_NAME: string;
  SITE_DESCRIPTION: string;
  absoluteUrl: (path: string) => string;
};

const root = process.cwd();
const dist = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');

const entry = (await import(
  pathToFileURL(path.join(ssrDir, 'entry-server.js')).href
)) as ServerEntry;
const { render, posts, SITE_URL, SITE_NAME, SITE_DESCRIPTION, absoluteUrl } =
  entry;

const template = readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!template.includes('<div id="root"></div>')) {
  throw new Error('[prerender] dist/index.html has no empty <div id="root">');
}

const fill = (head: string, body: string) =>
  template
    .replace('</head>', `    ${head}\n  </head>`)
    .replace('<div id="root"></div>', `<div id="root">${body}</div>`);

const write = (file: string, content: string) => {
  const target = path.join(dist, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
};

const fileFor = (url: string) =>
  url === '/' ? 'index.html' : `${url.slice(1)}.html`;

const staticRoutes = ['/', '/posts', '/about', '/contact'];
const postRoutes = posts.map(post => `/posts/${post.slug}`);

for (const url of [...staticRoutes, ...postRoutes]) {
  const { html, head, notFound } = await render(url);
  if (notFound) throw new Error(`[prerender] ${url} rendered as not found`);
  write(fileFor(url), fill(head, html));
}

// Unknown paths get this page with a real 404 status (no catch-all rewrite).
{
  const { html } = await render('/__not-found__');
  write(
    '404.html',
    fill(
      `<title data-prerender>Page not found | ${SITE_NAME}</title>\n    <meta name="robots" content="noindex" data-prerender />`,
      html
    )
  );
}

const xmlEscape = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const latest = posts[0]?.date;
const sitemapEntries = [
  ...staticRoutes.map(url => ({
    loc: absoluteUrl(url),
    lastmod: url === '/' || url === '/posts' ? latest : undefined
  })),
  ...posts.map(post => ({
    loc: absoluteUrl(`/posts/${post.slug}`),
    lastmod: post.date
  }))
];

write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapEntries
  .map(
    ({ loc, lastmod }) =>
      `  <url><loc>${xmlEscape(loc)}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}</url>`
  )
  .join('\n')}
</urlset>
`
);

write(
  'robots.txt',
  `User-agent: *
Allow: /
Disallow: /api/

Sitemap: ${SITE_URL}/sitemap.xml
`
);

const rssDate = (date: string) => new Date(`${date}T00:00:00Z`).toUTCString();

write(
  'rss.xml',
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(SITE_NAME)}</title>
    <link>${SITE_URL}/</link>
    <description>${xmlEscape(SITE_DESCRIPTION)}</description>
    <language>en</language>
    <atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
${latest ? `    <lastBuildDate>${rssDate(latest)}</lastBuildDate>\n` : ''}${posts
    .map(post => {
      const url = absoluteUrl(`/posts/${post.slug}`);
      return `    <item>
      <title>${xmlEscape(post.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${rssDate(post.date)}</pubDate>
${post.description ? `      <description>${xmlEscape(post.description)}</description>\n` : ''}${post.tags
        .map(tag => `      <category>${xmlEscape(tag)}</category>\n`)
        .join('')}    </item>`;
    })
    .join('\n')}
  </channel>
</rss>
`
);

rmSync(ssrDir, { recursive: true, force: true });

console.log(
  `[prerender] ${staticRoutes.length + postRoutes.length} pages, 404.html, sitemap.xml, robots.txt, rss.xml`
);
