import {
  createFileRoute,
  Link,
  notFound,
  useLocation
} from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';

import AnimatedPage from '@/components/AnimatedPage';
import Comments from '@/components/Comments';
import {
  formatDate,
  getPost,
  sortOptions,
  type PostsSearch
} from '@/lib/posts';
import { breadcrumbSchema, personSchema, seo, shareImageUrl } from '@/lib/seo';
import { SITE_URL, absoluteUrl } from '@/lib/site';

const excerpt = (html: string) => {
  const text = html
    .replace(/<pre[\s\S]*?<\/pre>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > 155
    ? `${text.slice(0, 155).replace(/\s+\S*$/, '')}…`
    : text;
};

export const Route = createFileRoute('/posts/$slug')({
  loader: async ({ params }) => {
    const post = await getPost(params.slug);
    if (!post) {
      throw notFound();
    }

    return post;
  },
  head: ({ loaderData: post }) => {
    if (!post) return {};

    const path = `/posts/${post.slug}`;
    const description = post.description ?? excerpt(post.html);

    return seo({
      title: post.title,
      description,
      path,
      type: 'article',
      image: post.cover,
      imageAlt: post.title,
      article: { publishedTime: post.date },
      jsonLd: [
        {
          '@type': 'BlogPosting',
          headline: post.title,
          description,
          url: absoluteUrl(path),
          mainEntityOfPage: absoluteUrl(path),
          datePublished: post.date,
          dateModified: post.date,
          image: shareImageUrl(post.cover),
          keywords: post.tags.join(', '),
          timeRequired: `PT${post.readingTime}M`,
          inLanguage: 'en',
          author: personSchema,
          publisher: { '@id': `${SITE_URL}/#person` }
        },
        breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Posts', path: '/posts' },
          { name: post.title, path }
        ])
      ]
    });
  },
  component: SinglePostPage
});

function SinglePostPage() {
  const post = Route.useLoaderData();
  const fromSearch = useLocation({
    select: location => location.state.postsSearch
  });

  return (
    <AnimatedPage>
      <div>
        <Breadcrumbs title={post.title} fromSearch={fromSearch} />
        {post.cover && (
          <img
            src={post.cover}
            alt=""
            className="mb-6 aspect-video w-full rounded-lg object-cover"
          />
        )}
        <header className="mb-8">
          <h1 className="font-Rounded1c text-3xl font-bold dark:text-[#EEEEEE]">
            {post.title}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            <time dateTime={post.date}>{formatDate(post.date)}</time> ·{' '}
            {post.readingTime} min read
            {post.tags.map(tag => (
              <span key={tag}>
                {' · '}
                <Link
                  to="/posts"
                  search={{ tags: [tag] }}
                  className="text-brand underline-offset-4 hover:underline"
                >
                  #{tag}
                </Link>
              </span>
            ))}
          </p>
        </header>
        <div
          className="prose max-w-none dark:prose-invert prose-headings:font-Rounded1c prose-a:text-brand prose-img:rounded-lg"
          dangerouslySetInnerHTML={{ __html: post.html }}
        />
        <Comments key={post.slug} slug={post.slug} />
      </div>
    </AnimatedPage>
  );
}

type BreadcrumbsProps = {
  title: string;
  fromSearch?: PostsSearch;
};

function Breadcrumbs({ title, fromSearch }: BreadcrumbsProps) {
  const filterLabel = fromSearch?.tags?.length
    ? fromSearch.tags.map(tag => `#${tag}`).join(', ')
    : fromSearch?.sort && sortOptions[fromSearch.sort]?.label;

  const linkClass =
    'underline-offset-4 transition-colors hover:text-brand hover:underline';
  const separator = <ChevronRight size={14} aria-hidden className="shrink-0" />;

  return (
    <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted-foreground">
      <ol className="flex min-w-0 items-center gap-1.5">
        <li className="flex shrink-0 items-center gap-1.5">
          <Link to="/posts" className={`${linkClass} shrink-0`}>
            Posts
          </Link>
          {separator}
        </li>
        {filterLabel && (
          <li className="flex min-w-0 items-center gap-1.5">
            <Link
              to="/posts"
              search={fromSearch}
              className={`${linkClass} truncate`}
            >
              {filterLabel}
            </Link>
            {separator}
          </li>
        )}
        <li
          aria-current="page"
          className="min-w-0 truncate text-foreground dark:text-[#EEEEEE]"
        >
          {title}
        </li>
      </ol>
    </nav>
  );
}
