import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

try {
  if ('serviceWorker' in navigator) {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore SW errors in restricted in-app WebViews
      },
    });
  }
} catch {
  // Ignore SW registration failure on unsupported WebViews
}

createRoot(document.getElementById('root')!).render(<App />);
