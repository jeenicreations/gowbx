import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { NavPatternsApp } from './navPatterns/NavPatternsApp';

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  });
}

const path = window.location.pathname;
const showFullDashboard =
  path.startsWith('/wb') || path.startsWith('/attendance/') || path.startsWith('/data/');

createRoot(document.getElementById('root')!).render(
  <StrictMode>{showFullDashboard ? <App /> : <NavPatternsApp />}</StrictMode>
);
