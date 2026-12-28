import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App';
import './styles.css';

// Hosted preview builds (VITE_PREVIEW=1) cannot use URL paths, so they route in memory. Normal builds use real URLs.
createRoot(document.getElementById('root')!).render(<StrictMode>{import.meta.env.VITE_PREVIEW ? <MemoryRouter><App /></MemoryRouter> : <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}><App /></BrowserRouter>}</StrictMode>);
