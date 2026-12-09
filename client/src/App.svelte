<script lang="ts">
  import Router, { push, router } from 'svelte-spa-router';
  import { readable } from 'svelte/store';
  import Toaster from './lib/components/ui/Toaster.svelte';
  import { authClient } from './lib/auth-client';
  import { routes } from './routes';

  const location = readable(router.location, (set) => {
    const updateLocation = () => set(router.location);
    window.addEventListener('hashchange', updateLocation);

    return () => window.removeEventListener('hashchange', updateLocation);
  });

  const sessionStore = authClient.useSession();
  let session = $state(sessionStore.get());

  // Keep redirects reactive to sign-in and sign-out updates from Better Auth.
  $effect(() => {
    return sessionStore.subscribe((value) => {
      session = value;
    });
  });

  $effect(() => {
    const path = $location;

    if (path === '/') return;
    if (session.isPending) return;

    const isAuthenticated = Boolean(session.data);
    const isAuthRoute = path === '/login' || path === '/register';
    const isProtectedRoute =
      path === '/dashboard' ||
      path === '/applications' ||
      /^\/applications\/[^/]+$/.test(path) ||
      path === '/contacts' ||
      /^\/contacts\/[^/]+$/.test(path) ||
      path === '/calendar' ||
      path === '/resumes' ||
      path === '/profile';

    if (isAuthenticated && isAuthRoute) {
      void push('/dashboard');
    } else if (!isAuthenticated && isProtectedRoute) {
      void push('/login');
    }
  });

  function handleConditionsFailed(detail: { route: string | RegExp }) {
    const isAuthRoute = detail.route === '/login' || detail.route === '/register';
    void push(isAuthRoute ? '/dashboard' : '/login');
  }
</script>

<Router {routes} restoreScrollState onConditionsFailed={handleConditionsFailed} />
<Toaster />
