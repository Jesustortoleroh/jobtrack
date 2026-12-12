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
  '/verify-email': wrap({
    asyncComponent: () => import('./pages/VerifyEmail.svelte'),
  }),
  '/dashboard': wrap({
    asyncComponent: () => import('./features/dashboard/pages/Dashboard.svelte'),
    conditions: [requireAuthentication],
  }),
  '/applications': wrap({
    asyncComponent: () => import('./features/applications/pages/Applications.svelte'),
    conditions: [requireAuthentication],
  }),
  '/applications/:id': wrap({
    asyncComponent: () => import('./features/applications/pages/ApplicationDetail.svelte'),
    conditions: [requireAuthentication],
  }),
  '/contacts': wrap({
    asyncComponent: () => import('./features/contacts/pages/Contacts.svelte'),
    conditions: [requireAuthentication],
  }),
  '/contacts/:id': wrap({
    asyncComponent: () => import('./features/contacts/pages/ContactDetail.svelte'),
    conditions: [requireAuthentication],
  }),
  '/calendar': wrap({
    asyncComponent: () => import('./features/events/pages/Calendar.svelte'),
    conditions: [requireAuthentication],
  }),
  '/resumes': wrap({
    asyncComponent: () => import('./features/resumes/pages/Resumes.svelte'),
    conditions: [requireAuthentication],
  }),
  '/profile': wrap({
    asyncComponent: () => import('./features/profile/pages/Profile.svelte'),
    conditions: [requireAuthentication],
  }),
  '*': wrap({
    asyncComponent: () => import('./pages/NotFound.svelte'),
  }),
};
