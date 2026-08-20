import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

// تسجيل Service Worker
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      console.log('Service Worker registered successfully:', registration);

      navigator.serviceWorker.addEventListener('message', (event) => {
        if (event.data.type === 'SYNC_COMPLETE') {
          window.dispatchEvent(new CustomEvent('sync-complete', {
            detail: event.data
          }));
        }
      });
    } catch (error) {
      console.error('Service Worker registration failed:', error);
    }
  });
}

// كانت initializeDB() تُستدعى هنا وأيضًا داخل App.jsx (مرتين لكل
// تحميل صفحة). App.jsx يعتمد على نتيجتها لإظهار شاشة "جاري التحميل"،
// لذا أبقينا التهيئة هناك فقط وأزلناها من هذا الملف لتفادي التكرار
// غير الضروري (كلا الاستدعاءين كانا غير ضارين عمليًا بفضل فحص
// count === 0 في seedInitialData، لكن التكرار كان بلا داعٍ).
const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
