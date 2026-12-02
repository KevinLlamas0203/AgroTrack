import React from 'react';
import ReactDOM from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import router from './router';
import './assets/index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <RouterProvider router={router} />
    <Toaster position="top-right" toastOptions={{ duration: 4000, style: { background: '#0f172a', color: '#e2e8f0', border: '1px solid rgba(255,255,255,.1)', borderRadius: '14px', fontSize: '14px' }, success: { iconTheme: { primary: '#34d399', secondary: '#0f172a' } }, error: { iconTheme: { primary: '#fb7185', secondary: '#0f172a' } } }} />
  </React.StrictMode>,
);
