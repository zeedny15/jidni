import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { App } from './ui/App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Hook untuk pengujian otomatis (Playwright) & debugging.
import { useStore } from './store';
(window as unknown as { __jidni: typeof useStore }).__jidni = useStore;
import { loadCase } from './data/datasets';
import * as actions from './ui/actions';
import { TUTORIALS } from './content/tutorials';
Object.assign(window, { __jidniLoad: loadCase, __jidniActions: actions, __jidniTutorials: TUTORIALS });
