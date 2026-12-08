import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Akses untuk uji end-to-end (Playwright)
import { useStore } from './store';
(window as unknown as { __lab: typeof useStore }).__lab = useStore;
