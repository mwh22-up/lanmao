import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { cleanupTrash } from './services/noteService';
import { rebuildAllIndexes } from './services/kbService';

// Run startup tasks
cleanupTrash().catch(console.error);
rebuildAllIndexes().catch(console.error);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
