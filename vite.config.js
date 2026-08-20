import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // كانت الإعدادات القديمة تستخدم الاستراتيجية الافتراضية
      // (generateSW)، وهذا يجعل vite-plugin-pwa يولّد service worker
      // خاصًا به عند البناء ويكتب فوق public/sw.js — بينما src/index.jsx
      // يسجّل "/sw.js" يدويًا ويعتمد على منطقه المخصص (Background Sync
      // والإشعارات). الاثنان كانا يتصادمان. الآن نستخدم injectManifest
      // كي يأخذ Vite ملف sw.js المخصص ويحقن فيه فقط قائمة الملفات
      // الثابتة الصحيحة (بأسمائها المُجزّأة hash) بدل الأسماء الوهمية
      // القديمة "/static/js/main.js".
      strategies: 'injectManifest',
      srcDir: 'src',
      filename: 'sw.js',
      injectManifest: {
        // استثناء الصور الكبيرة من inject التلقائي، نتعامل معها في
        // sw.js عبر استراتيجية runtime caching الخاصة بنا
        globPatterns: ['**/*.{js,css,html,ico,png,svg}']
      },
      registerType: 'autoUpdate',
      // index.jsx يسجّل الـ service worker يدويًا بنفسه، فنعطّل
      // التسجيل التلقائي لـ vite-plugin-pwa تجنبًا لتسجيل مزدوج.
      injectRegister: false,
      includeAssets: [
        'icons/icon-192x192.png',
        'icons/icon-512x512.png',
        'icons/icon-72x72.png'
      ],
      manifest: false // نستخدم manifest.json المخصص في public/
    })
  ],
  server: {
    port: 3000,
    host: true
  }
});
