import { createRouter, type RouterHistory } from '@tanstack/react-router';

import { routeTree } from './routeTree.gen';
import { queryClient } from './lib/queryClient';
import StatusPage from './components/StatusPage';
import { Button } from './components/ui/Button';

export const createAppRouter = (history?: RouterHistory) =>
  createRouter({
    routeTree,
    history,
    context: { queryClient },
    defaultPreload: 'intent',
    defaultPreloadStaleTime: 0,
    scrollRestoration: true,
    defaultNotFoundComponent: () => (
      <StatusPage
        title={
          <>
            <span className="text-5xl">404</span> Not found
          </>
        }
        message="Sorry, the page you're looking for doesn't exist."
      />
    ),
    defaultErrorComponent: ({ reset }) => (
      <StatusPage
        title={<span className="text-5xl">Oops...</span>}
        message="Something went wrong!"
        action={<Button onClick={reset}>Try again</Button>}
      />
    )
  });

export type AppRouter = ReturnType<typeof createAppRouter>;

declare module '@tanstack/react-router' {
  interface Register {
    router: AppRouter;
  }
}
