import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter, MemoryRouter } from 'react-router-dom';
import './styles.css';
import App from './App';
import { allRoutes } from './data';
import './polish.css';

// Hosted preview builds (VITE_PREVIEW=1) cannot use URL paths, so they route in memory. Normal builds use real URLs.
// In-page anchors (<a href="#section">) scroll instead of changing the address, so they work under every router.
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
  const id = a?.getAttribute('href')?.slice(1);
  if (!a || !id || id.startsWith('/')) return;
  e.preventDefault();
  setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0);
});

// VITE_PREVIEW=1: in-memory routing for the hosted preview. VITE_HASH=1: hash routing for a sub-folder deploy on a static host. Default: real URLs.
const tree = import.meta.env.VITE_PREVIEW ? <MemoryRouter><App /></MemoryRouter>
  : import.meta.env.VITE_HASH ? <HashRouter><App /></HashRouter>
  : <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}><App /></BrowserRouter>;
(window as unknown as { __routes: () => string[] }).__routes = allRoutes; // read by the build to write one page file per address
createRoot(document.getElementById('root')!).render(<StrictMode>{tree}</StrictMode>);
