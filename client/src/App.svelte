<script lang="ts">
  import Router, { push, router } from 'svelte-spa-router';
  import { readable } from 'svelte/store';
  import Toaster from './lib/components/Toaster.svelte';
  import ContactDetailsPage from './pages/ContactDetailsPage.svelte';
  import ContactsPage from './pages/ContactsPage.svelte';
  import DashboardPage from './pages/DashboardPage.svelte';
  import ApplicationsPage from './pages/Applications.svelte';
  import SignInPage from './pages/SignInPage.svelte';
  import SignUpPage from './pages/SignUpPage.svelte';
  import { authClient } from './lib/auth-client';
  import { routes } from './routes';

  const location = readable(router.location, (set) => {
    const updateLocation = () => set(router.location);
    window.addEventListener('hashchange', updateLocation);

    return () => window.removeEventListener('hashchange', updateLocation);
  });

  function navigate(path: string) {
    window.history.pushState({}, '', path);
    pathname = path;
    window.scrollTo(0, 0);
    menuOpen = false;
  }

  function scrollToId(id: string) {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    menuOpen = false;
  }

  function pageTitle(path: string) {
    if (path === '/signup') return 'Create your account — JobTrack';
    if (path === '/signin') return 'Sign in — JobTrack';
    if (path === '/dashboard') return 'Dashboard — JobTrack';
    if (path === '/applications' || path === '/applications/new') return 'Applications — JobTrack';
    if (path === '/contacts') return 'Contacts — JobTrack';
    if (path.startsWith('/contacts/')) return 'Contact — JobTrack';
    return 'JobTrack — Own your job search';
  }
</script>

<svelte:head><title>{pageTitle(pathname)}</title></svelte:head>

{#if pathname === '/signup'}
  <SignUpPage onNavigate={navigate} />
{:else if pathname === '/signin'}
  <SignInPage onNavigate={navigate} />
{:else if pathname === '/dashboard'}
  <DashboardPage onNavigate={navigate} />
{:else if pathname === '/applications' || pathname === '/applications/new'}
  <ApplicationsPage
    onNavigate={navigate}
    initialDialogOpen={pathname === '/applications/new'}
  />
{:else if pathname === '/contacts'}
  <ContactsPage onNavigate={navigate} />
{:else if pathname.startsWith('/contacts/')}
  <ContactDetailsPage contactId={decodeURIComponent(pathname.slice('/contacts/'.length))} onNavigate={navigate} />
{:else}
<header class="site-header">
  <a class="brand" href="#top" aria-label="JobTrack home">
    <span class="brand-mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 8.5h14v10H5zM9 8.5V6h6v2.5M5 12h14M10 12v2h4v-2" /></svg></span>
    <span>JobTrack</span>
  </a>
  <button class="menu-button" type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onclick={() => (menuOpen = !menuOpen)}><span></span><span></span></button>
  <nav class:open={menuOpen} aria-label="Main navigation">
    <button type="button" onclick={() => scrollToId('features')}>Features</button>
    <button type="button" onclick={() => scrollToId('how-it-works')}>How it works</button>
    <button type="button" onclick={() => navigate('/signin')}>Sign in</button>
    <button class="nav-cta" type="button" onclick={() => navigate('/signup')}>Get started</button>
  </nav>
</header>

<main id="top">
  <section class="hero" aria-labelledby="hero-title">
    <div class="hero-copy">
      <p class="eyebrow"><span></span> Your search, finally organized</p>
      <h1 id="hero-title">Own your<br /><em>job search.</em></h1>
      <p class="hero-lede">Applications, interviews, resumes, and follow-ups—brought together in one focused workspace.</p>
      <div class="hero-actions">
        <button class="button button-primary" type="button" onclick={() => navigate('/signup')}>Start tracking free <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7 4 6 6-6 6M3 10h10" /></svg></button>
        <button class="text-link" type="button" onclick={() => scrollToId('how-it-works')}>See how it works <span aria-hidden="true">↓</span></button>
      </div>
      <p class="microcopy"><span class="avatar-stack" aria-hidden="true"><i>R</i><i>C</i><i>J</i></span> Built for job seekers, by job seekers.</p>
    </div>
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
      /^\/applications\/[^/]+$/.test(path);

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
