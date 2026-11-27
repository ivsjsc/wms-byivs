import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isNativePlatform } from './lib/platform';
import { initNativeShell } from './lib/nativeShell';

// Global error handler to catch and filter out extension-related errors
window.addEventListener('error', (event) => {
  // Check if the error is related to browser extensions or frame issues
  if (
    event.error &&
    (
      event.error.message?.includes('FrameDoesNotExistError') ||
      event.error.message?.includes('Frame') ||
      event.error.stack?.includes('chrome-extension') ||
      event.error.stack?.includes('moz-extension') ||
      event.error.message?.includes('Extension') ||
      event.error.message?.includes('extension')
    )
  ) {
    // Suppress browser extension errors that don't affect our app
    console.warn('Browser extension error suppressed:', event.error);
    event.preventDefault();
    return true;
  }
  
  // For all other errors, log them normally
  console.error('Global error caught:', event.error);
});

// Handle unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  // Check if the reason is related to browser extensions
  if (
    event.reason &&
    typeof event.reason === 'object' &&
    (
      event.reason.message?.includes('FrameDoesNotExistError') ||
      event.reason.message?.includes('Extension') ||
      event.reason.message?.includes('extension')
    )
  ) {
    console.warn('Unhandled rejection from browser extension suppressed:', event.reason);
    event.preventDefault();
    return true;
  }
  
  console.error('Unhandled promise rejection:', event.reason);
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

if (isNativePlatform()) {
  void initNativeShell();
} else if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch((e) => console.error('SW register failed', e));
  });
}
