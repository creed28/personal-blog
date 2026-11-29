import { renderToString } from 'react-dom/server';
import { createMemoryHistory } from '@tanstack/react-router';

import App from './App';
import { createAppRouter } from './router';
import { posts } from './lib/posts';

export { posts };
export { SITE_DESCRIPTION, SITE_NAME, SITE_URL, absoluteUrl } from './lib/site';

type Attrs = Record<string, unknown>;

/** src/main.tsx removes these once the router renders its own head tags. */
const MARK = ' data-prerender';

const escapeAttr = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const escapeText = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const attrsToString = (attrs: Attrs) =>
  Object.entries(attrs)
    .filter(([, value]) => value != null && value !== false)
    .map(([key, value]) => ` ${key}="${escapeAttr(String(value))}"`)
    .join('');

function headTags(router: ReturnType<typeof createAppRouter>) {
  const matches = router.state.matches;
  const tags: string[] = [];
  const seen = new Set<string>();
  let title: string | undefined;

  for (const meta of matches.flatMap(m => m.meta ?? []).reverse()) {
    if (!meta) continue;
    if ('title' in meta && meta.title) {
      title ??= meta.title;
    } else {
      const key = (meta as Attrs).name ?? (meta as Attrs).property;
      if (typeof key === 'string') {
        if (seen.has(key)) continue;
        seen.add(key);
      }
      tags.unshift(`<meta${attrsToString(meta as Attrs)}${MARK} />`);
    }
  }

  for (const link of matches.flatMap(m => m.links ?? [])) {
    if (link) tags.push(`<link${attrsToString(link as Attrs)}${MARK} />`);
  }

  for (const script of matches.flatMap(m => m.headScripts ?? [])) {
    if (!script) continue;
    const { children, ...attrs } = script as Attrs;
    tags.push(
      `<script${attrsToString(attrs)}${MARK}>${children ?? ''}</script>`
    );
  }

  if (title) tags.unshift(`<title${MARK}>${escapeText(title)}</title>`);
  return tags.join('\n    ');
}

export async function render(url: string) {
  const router = createAppRouter(
    createMemoryHistory({ initialEntries: [url] })
  );
  await router.load();

  const html = renderToString(<App router={router} />);
  const notFound = router.state.matches.some(m => m.status === 'notFound');

  return { html, head: headTags(router), notFound };
}
