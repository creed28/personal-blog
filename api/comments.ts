import { createHash } from 'node:crypto';

import { db, error, json } from './_lib/http.js';

const LIMITS = { slug: 200, body: 2000, email: 254 } as const;
const RATE_LIMIT = { max: 5, windowMinutes: 10 } as const;
const PAGE = { default: 10, max: 50, sinceMax: 500 } as const;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type CommentRow = {
  id: string;
  authorEmail: string;
  body: string;
  createdAt: string;
};

type PublicComment = {
  id: string;
  author: string;
  body: string;
  createdAt: string;
};

function clean(value: unknown, max: number): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  // eslint-disable-next-line no-control-regex
  const text = value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  return text.length >= 1 && text.length <= max ? text : null;
}

function maskEmail(email: string): string {
  const at = email.lastIndexOf('@');

  return `${email.slice(0, 1)}***${email.slice(at)}`;
}

const toPublic = ({ authorEmail, ...rest }: CommentRow): PublicComment => ({
  ...rest,
  author: maskEmail(authorEmail)
});

function clientIpHash(request: Request): string | null {
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip');

  if (!ip) {
    return null;
  }

  const salt = process.env.IP_HASH_SALT ?? '';

  return createHash('sha256')
    .update(salt + ip)
    .digest('hex');
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;

  const slug = clean(params.get('slug'), LIMITS.slug);

  if (!slug) {
    return error('Missing or invalid slug', 400);
  }

  const cursor = params.get('cursor');
  const since = params.get('since');

  for (const value of [cursor, since]) {
    if (value !== null && !/^\d{1,19}$/.test(value)) {
      return error('Invalid cursor', 400);
    }
  }

  if (cursor !== null && since !== null) {
    return error('Use either cursor or since, not both', 400);
  }

  const limit =
    since !== null
      ? PAGE.sinceMax
      : Math.min(
          Math.max(
            Number.parseInt(params.get('limit') ?? '', 10) || PAGE.default,
            1
          ),
          PAGE.max
        );

  const sql = db();

  const [rows, [{ total }]] = (await Promise.all([
    sql`
      select id::text, author_email as "authorEmail", body, created_at as "createdAt"
      from comments
      where post_slug = ${slug} and not hidden
        and (${cursor}::bigint is null or id < ${cursor}::bigint)
        and (${since}::bigint is null or id >= ${since}::bigint)
      order by comments.id desc
      limit ${limit + 1}
    `,
    sql`
      select count(*)::int as total
      from comments
      where post_slug = ${slug} and not hidden
    `
  ])) as [CommentRow[], { total: number }[]];

  const page = rows.slice(0, limit);
  const last = page.at(-1);

  let hasMore = rows.length > limit;

  if (since !== null && !hasMore && last) {
    const [{ older }] = (await sql`
      select exists (
        select 1 from comments
        where post_slug = ${slug} and not hidden and id < ${last.id}::bigint
      ) as older
    `) as { older: boolean }[];

    hasMore = older;
  }

  return json({
    comments: page.map(toPublic),
    nextCursor: hasMore && last ? last.id : null,
    total
  });
}

export async function POST(request: Request) {
  let payload: Record<string, unknown>;

  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return error('Invalid JSON body', 400);
  }

  if (payload.website) {
    return json({ ok: true }, 201);
  }

  const slug = clean(payload.slug, LIMITS.slug);
  const email = clean(payload.email, LIMITS.email);
  const body = clean(payload.body, LIMITS.body);

  if (!slug) {
    return error('Invalid post', 400);
  }

  if (!email || !EMAIL_RE.test(email)) {
    return error('Please enter a valid email', 400);
  }

  if (!body) {
    return error(`Comment must be 1–${LIMITS.body} characters`, 400);
  }

  const sql = db();
  const ipHash = clientIpHash(request);

  if (ipHash) {
    const [{ count }] = (await sql`
      select count(*)::int as count
      from comments
      where ip_hash = ${ipHash}
        and created_at > now() - make_interval(mins => ${RATE_LIMIT.windowMinutes})
    `) as { count: number }[];

    if (count >= RATE_LIMIT.max) {
      return error('Too many comments, please try again later', 429);
    }
  }

  const [row] = (await sql`
    insert into comments (post_slug, author_email, body, ip_hash)
    values (${slug}, ${email}, ${body}, ${ipHash})
    returning id::text, author_email as "authorEmail", body, created_at as "createdAt"
  `) as CommentRow[];

  return json(toPublic(row), 201);
}
