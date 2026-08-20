import { useState, useEffect } from 'react';

export const useNetworkStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [connectionType, setConnectionType] = useState('unknown');

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    // كان الكود القديم يعمل "return" مبكرًا داخل الشرط التالي عندما
    // navigator.connection متوفر (معظم متصفحات أندرويد)، فكان هذا
    // يمنع تسجيل مستمعي online/offline نهائيًا، فتبقى isOnline
    // ثابتة على قيمتها الأولية ولا تتحدث أبدًا. الآن نسجل الاثنين دائمًا.
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    let connection;
    let handleConnectionChange;
    if ('connection' in navigator) {
      connection = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      setConnectionType(connection.effectiveType || connection.type || 'unknown');

      handleConnectionChange = () => {
        setConnectionType(connection.effectiveType || connection.type || 'unknown');
      };
      connection.addEventListener('change', handleConnectionChange);
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (connection && handleConnectionChange) {
        connection.removeEventListener('change', handleConnectionChange);
      }
    };
  }, []);

  return { isOnline, connectionType };
};
