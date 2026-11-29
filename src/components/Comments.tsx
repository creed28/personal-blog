import { useState, type SubmitEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import Spinner from '@/components/ui/Spinner';
import { Textarea } from '@/components/ui/Textarea';
import {
  COMMENT_LIMITS,
  commentsQueryKey,
  fetchComments,
  formatCommentDate,
  notifyNewComment,
  postComment,
  type Comment,
  type CommentsPage
} from '@/lib/comments';

const EMAIL_STORAGE_KEY = 'comment-author-email';

const commentAnchor = (id: string) => `comment-${id}`;

type CommentsProps = {
  slug: string;
};

export default function Comments({ slug }: CommentsProps) {
  const queryClient = useQueryClient();
  const queryKey = commentsQueryKey(slug);

  const getCached = () => queryClient.getQueryData<CommentsPage>(queryKey);

  const comments = useQuery({
    queryKey,
    queryFn: async () => {
      const since = getCached()?.comments.at(-1)?.id ?? null;
      const fresh = await fetchComments(slug, { since });

      const current = getCached();
      const older = since
        ? (current?.comments ?? []).filter(c => Number(c.id) < Number(since))
        : [];

      return older.length && current
        ? {
            ...fresh,
            comments: [...fresh.comments, ...older],
            nextCursor: current.nextCursor
          }
        : fresh;
    }
  });

  const loadMore = useMutation({
    mutationFn: (cursor: string) => fetchComments(slug, { cursor }),
    onSuccess: page => {
      queryClient.setQueryData<CommentsPage>(queryKey, old => {
        if (!old) {
          return page;
        }

        const shown = new Set(old.comments.map(c => c.id));

        return {
          comments: [
            ...old.comments,
            ...page.comments.filter(c => !shown.has(c.id))
          ],
          nextCursor: page.nextCursor,
          total: page.total
        };
      });
    }
  });

  const [email, setEmail] = useState(() =>
    typeof localStorage === 'undefined'
      ? ''
      : (localStorage.getItem(EMAIL_STORAGE_KEY) ?? '')
  );
  const [body, setBody] = useState('');

  const submit = useMutation({
    mutationFn: postComment,
    onSuccess: created => {
      if (created.id) {
        queryClient.setQueryData<CommentsPage>(
          queryKey,
          old =>
            old && {
              ...old,
              comments: [created, ...old.comments],
              total: old.total + 1
            }
        );

        notifyNewComment({ slug, email: email.trim(), comment: created });
      }

      localStorage.setItem(EMAIL_STORAGE_KEY, email.trim());
      setBody('');
      toast.success('Thanks for your comment!');
    },
    onError: error => toast.error(error.message)
  });

  const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();

    const website = new FormData(event.currentTarget).get('website');
    submit.mutate({
      slug,
      email: email.trim(),
      body: body.trim(),
      website: typeof website === 'string' ? website : undefined
    });
  };

  const loaded = comments.data?.comments ?? [];
  const count = comments.data?.total ?? 0;
  const nextCursor = comments.data?.nextCursor ?? null;

  return (
    <section aria-labelledby="comments-heading" className="mt-12 border-t pt-8">
      <h2
        id="comments-heading"
        className="font-Rounded1c text-2xl font-bold dark:text-[#EEEEEE]"
      >
        Comments{count > 0 ? ` (${count})` : ''}
      </h2>

      <div className="mt-4">
        {comments.isPending && (
          <div className="flex justify-center py-6">
            <Spinner />
          </div>
        )}
        {comments.isError && !comments.data && (
          <p className="text-sm text-muted-foreground">
            Couldn't load comments.{' '}
            <button
              type="button"
              onClick={() => comments.refetch()}
              className="text-brand underline-offset-4 hover:underline"
            >
              Try again
            </button>
          </p>
        )}
        {comments.isSuccess && loaded.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No comments yet. Be the first!
          </p>
        )}
        {loaded.length > 0 && (
          <ul className="flex flex-col gap-4">
            {loaded.map(comment => (
              <li key={comment.id}>
                <CommentItem comment={comment} />
              </li>
            ))}
          </ul>
        )}
        {nextCursor && (
          <div className="mt-4 flex flex-col items-center gap-1">
            <Button
              type="button"
              variant="outline"
              className="px-5 py-2"
              onClick={() => loadMore.mutate(nextCursor)}
              disabled={loadMore.isPending}
            >
              {loadMore.isPending ? 'Loading...' : 'Load more'}
            </Button>
            <span className="text-xs text-muted-foreground">
              Showing {loaded.length} of {count}
            </span>
          </div>
        )}
        {loadMore.isError && (
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Couldn't load more comments. Try again.
          </p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col">
        <Input
          type="email"
          name="email"
          placeholder="Email"
          aria-label="Email"
          aria-describedby="comment-email-hint"
          autoComplete="email"
          className="formInput"
          maxLength={COMMENT_LIMITS.email}
          value={email}
          onChange={event => setEmail(event.target.value)}
          required
        />
        <p
          id="comment-email-hint"
          className="mt-1 pl-3.25 text-xs text-muted-foreground"
        >
          Shown partially next to your comment, e.g. j***@gmail.com.
        </p>
        <Textarea
          name="body"
          placeholder="Leave a comment..."
          aria-label="Comment"
          className="formTextArea h-32"
          maxLength={COMMENT_LIMITS.body}
          value={body}
          onChange={event => setBody(event.target.value)}
          required
        />
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="absolute left-[-9999px] h-px w-px opacity-0"
        />
        <div className="flex items-center justify-between gap-4">
          <Button
            type="submit"
            size="md"
            className="w-auto min-w-24 px-5"
            disabled={submit.isPending}
          >
            {submit.isPending ? 'Posting...' : 'Post comment'}
          </Button>
          <span className="text-xs text-muted-foreground">
            {body.length}/{COMMENT_LIMITS.body}
          </span>
        </div>
      </form>
    </section>
  );
}

function CommentItem({ comment }: { comment: Comment }) {
  return (
    <article
      id={commentAnchor(comment.id)}
      className="scroll-mt-24 rounded-lg bg-[#F5F0E8] p-4 dark:bg-[#313134]"
    >
      <p className="text-sm">
        <span className="font-semibold dark:text-[#EEEEEE]">
          {comment.author}
        </span>
        <span className="text-muted-foreground">
          {' · '}
          <time
            dateTime={comment.createdAt}
            title={new Date(comment.createdAt).toLocaleString()}
          >
            {formatCommentDate(comment.createdAt)}
          </time>
        </span>
      </p>
      <p className="mt-2 wrap-break-word whitespace-pre-wrap dark:text-[#E6E6E6]">
        {comment.body}
      </p>
    </article>
  );
}
