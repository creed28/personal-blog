import { lazy, Suspense } from 'react';
import {
  HeadContent,
  Outlet,
  createRootRouteWithContext,
  rootRouteId,
  useMatches
} from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';

import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import { Toaster } from '@/components/ui/Sonner';
import { AUTHOR, SITE_DESCRIPTION, SITE_LOCALE, SITE_NAME } from '@/lib/site';

const DeskScene =
  Object.values(
    import.meta.glob<{ default: () => React.ReactNode }>(
      '../components/desk-scene/DeskScene.tsx',
      { eager: true }
    )
  )[0]?.default ?? (() => null);

type RouterContext = {
  queryClient: QueryClient;
};

const Devtools = import.meta.env.DEV
  ? lazy(async () => {
      const [{ TanStackRouterDevtools }, { ReactQueryDevtools }] =
        await Promise.all([
          import('@tanstack/react-router-devtools'),
          import('@tanstack/react-query-devtools')
        ]);
      return {
        default: () => (
          <>
            <TanStackRouterDevtools position="bottom-right" />
            <ReactQueryDevtools buttonPosition="bottom-left" />
          </>
        )
      };
    })
  : () => null;

export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({
    meta: [
      { title: SITE_NAME },
      { name: 'description', content: SITE_DESCRIPTION },
      { name: 'author', content: AUTHOR.name },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:locale', content: SITE_LOCALE },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary' }
    ],
    links: [
      {
        rel: 'alternate',
        type: 'application/rss+xml',
        title: SITE_NAME,
        href: '/rss.xml'
      }
    ]
  }),
  component: RootLayout
});

function RootLayout() {
  const showDeskScene = useMatches({
    select: matches => {
      const page = matches.at(-1);
      return (
        page !== undefined &&
        page.routeId !== rootRouteId &&
        page.routeId !== '/posts/$slug' &&
        page.status !== 'error' &&
        page.status !== 'notFound'
      );
    }
  });

  return (
    <>
      {!import.meta.env.SSR && <HeadContent />}
      <Navbar />
      <main className="mx-auto max-w-204 px-6 pt-24">
        {showDeskScene && <DeskScene />}
        <Outlet />
      </main>
      <Footer />
      <Toaster position="bottom-right" duration={4000} />
      <Suspense>
        <Devtools />
      </Suspense>
    </>
  );
}
