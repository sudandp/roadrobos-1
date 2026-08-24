import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import App from './App';

// Helper function to load Razorpay script
const loadRazorpayScript = (src: string) => {
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = () => {
      resolve(true);
    };
    script.onerror = () => {
      resolve(false);
    };
    document.body.appendChild(script);
  });
};

// Make the script loader globally available for components like PaymentModal
(window as any).loadRazorpayScript = loadRazorpayScript;

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
