import { CONTACT_EMAIL } from '@/constants/links';

export type Comment = {
  id: string;
  author: string;
  body: string;
  createdAt: string;
};

export type NewComment = {
  slug: string;
  email: string;
  body: string;
  website?: string;
};

export const COMMENT_LIMITS = { body: 2000, email: 254 } as const;

export const commentsQueryKey = (slug: string) => ['comments', slug] as const;

async function parse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };

  if (!res.ok) {
    throw new Error(data.error ?? `Request failed (${res.status})`);
  }

  return data;
}

export type CommentsPage = {
  comments: Comment[];
  nextCursor: string | null;
  total: number;
};

export const COMMENTS_PAGE_SIZE = 3;

export async function fetchComments(
  slug: string,
  { cursor, since }: { cursor?: string | null; since?: string | null } = {}
): Promise<CommentsPage> {
  const params = new URLSearchParams({
    slug,
    limit: String(COMMENTS_PAGE_SIZE)
  });

  if (cursor) {
    params.set('cursor', cursor);
  }

  if (since) {
    params.set('since', since);
  }

  const res = await fetch(`/api/comments?${params}`);

  return parse<CommentsPage>(res);
}

export async function postComment(input: NewComment): Promise<Comment> {
  const res = await fetch('/api/comments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input)
  });

  return parse<Comment>(res);
}

export function notifyNewComment({
  slug,
  email,
  comment
}: {
  slug: string;
  email: string;
  comment: Comment;
}): void {
  if (email.toLowerCase() === CONTACT_EMAIL.toLowerCase()) {
    return;
  }

  const link = `${window.location.origin}/posts/${encodeURIComponent(slug)}#comment-${comment.id}`;

  fetch(`https://formsubmit.co/ajax/${CONTACT_EMAIL}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: JSON.stringify({
      _subject: `New comment on "${slug}"`,
      _template: 'table',
      _captcha: 'false',
      email,
      post: slug,
      comment: comment.body,
      link,
      'to hide': `update comments set hidden = true where id = ${comment.id};`
    })
  }).catch(error => console.warn('[comments] notification failed', error));
}

const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60]
];

export function formatCommentDate(iso: string): string {
  const seconds = (new Date(iso).getTime() - Date.now()) / 1000;

  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) {
      return relative.format(Math.round(seconds / size), unit);
    }
  }

  return 'just now';
}
