import { authClient } from './lib/auth-client';
import { wrap, type RoutePrecondition } from 'svelte-spa-router/wrap';
import type { RouteDefinition } from 'svelte-spa-router';

async function isAuthenticated(): Promise<boolean> {
  const sessionStore = authClient.useSession();
  const currentSession = sessionStore.get();

  if (!currentSession.isPending) {
    return Boolean(currentSession.data);
  }

  // Wait for the initial session request so loading is not mistaken for logout.
  return new Promise<boolean>((resolve) => {
    let unsubscribe: (() => void) | undefined;

    const resolveWhenReady = (value: typeof currentSession) => {
      if (value.isPending) return;

      unsubscribe?.();
      resolve(Boolean(value.data));
    };

    unsubscribe = sessionStore.subscribe(resolveWhenReady);
    resolveWhenReady(sessionStore.get());
  });
}

const requireAuthentication: RoutePrecondition = async () => isAuthenticated();
const requireAnonymous: RoutePrecondition = async () => !(await isAuthenticated());

export const routes: RouteDefinition = {
  '/': wrap({
    asyncComponent: () => import('./pages/Landing.svelte'),
  }),
  '/login': wrap({
    asyncComponent: () => import('./pages/Login.svelte'),
    conditions: [requireAnonymous],
  }),
  '/register': wrap({
    asyncComponent: () => import('./pages/Register.svelte'),
    conditions: [requireAnonymous],
  }),
  '/dashboard': wrap({
    asyncComponent: () => import('./pages/Dashboard.svelte'),
    conditions: [requireAuthentication],
  }),
  '/applications': wrap({
    asyncComponent: () => import('./pages/Applications.svelte'),
    conditions: [requireAuthentication],
  }),
  '/applications/:id': wrap({
    asyncComponent: () => import('./pages/ApplicationDetail.svelte'),
    conditions: [requireAuthentication],
  }),
  '/contacts': wrap({
    asyncComponent: () => import('./pages/ContactsRoute.svelte'),
    conditions: [requireAuthentication],
  }),
  '/contacts/:id': wrap({
    asyncComponent: () => import('./pages/ContactDetailsRoute.svelte'),
    conditions: [requireAuthentication],
  }),
  '/calendar': wrap({
    asyncComponent: () => import('./pages/CalendarPage.svelte'),
    conditions: [requireAuthentication],
  }),
  '*': wrap({
    asyncComponent: () => import('./pages/NotFound.svelte'),
  }),
};
