import { AUTHOR, SITE_NAME, SITE_URL, absoluteUrl } from './site';

type SeoOptions = {
  title?: string;
  fullTitle?: string;
  description: string;
  path: string;
  image?: string;
  imageAlt?: string;
  type?: 'website' | 'article' | 'profile';
  article?: { publishedTime: string };
  jsonLd?: Record<string, unknown>[];
};

export const shareImageUrl = (src?: string) =>
  !src || src.startsWith('data:') || /\.svg(?:[?#]|$)/i.test(src)
    ? undefined
    : absoluteUrl(src);

export function seo({
  title,
  fullTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME,
  description,
  path,
  image,
  imageAlt,
  type = 'website',
  article,
  jsonLd = []
}: SeoOptions) {
  const url = absoluteUrl(path);
  const imageUrl = shareImageUrl(image);

  return {
    meta: [
      { title: fullTitle },
      { name: 'description', content: description },
      { property: 'og:title', content: title ?? SITE_NAME },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:type', content: type },
      ...(imageUrl
        ? [
            { property: 'og:image', content: imageUrl },
            ...(imageAlt
              ? [{ property: 'og:image:alt', content: imageAlt }]
              : [])
          ]
        : []),
      {
        name: 'twitter:card',
        content: imageUrl ? 'summary_large_image' : 'summary'
      },
      ...(article
        ? [
            {
              property: 'article:published_time',
              content: article.publishedTime
            },
            { property: 'article:author', content: AUTHOR.name }
          ]
        : [])
    ],
    links: [{ rel: 'canonical', href: url }],
    scripts: jsonLd.map(data => ({
      type: 'application/ld+json',
      children: JSON.stringify({
        '@context': 'https://schema.org',
        ...data
      }).replace(/</g, '\\u003c')
    }))
  };
}

export const personSchema = {
  '@type': 'Person',
  '@id': `${SITE_URL}/#person`,
  name: AUTHOR.name,
  url: `${SITE_URL}/about`,
  image: absoluteUrl(AUTHOR.image),
  jobTitle: 'Software Developer',
  sameAs: AUTHOR.sameAs
};

export const breadcrumbSchema = (items: { name: string; path: string }[]) => ({
  '@type': 'BreadcrumbList',
  itemListElement: items.map((item, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: item.name,
    item: absoluteUrl(item.path)
  }))
});
