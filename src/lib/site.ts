export const SITE_URL = 'https://hristo-blog.vercel.app';

export const SITE_NAME = "Hristo's Blog";

export const HOME_TITLE = `${SITE_NAME}: Film, Books, Fragrance, Fitness & Code`;

export const SITE_DESCRIPTION =
  'Personal blog of Hristo Zagorliev, a software developer from Bulgaria, writing about film, books, fragrance, fitness and software development.';

export const SITE_LOCALE = 'en_US';

export const AUTHOR = {
  name: 'Hristo Zagorliev',
  image: '/assets/images/hristo.png',
  sameAs: [
    'https://github.com/creed28',
    'https://www.instagram.com/hristo.zagorliev/',
    'https://www.facebook.com/hristo.zagorliev/'
  ]
};

export const absoluteUrl = (path: string) =>
  /^https?:\/\//.test(path) ? path : `${SITE_URL}${path}`;
