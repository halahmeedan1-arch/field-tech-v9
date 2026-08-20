export const openMapApp = (lat, lng, label = '') => {
  // ملاحظة: مخطط geo: مدعوم على أندرويد فقط. iOS (المدعوم صراحة في
  // index.html عبر apple-mobile-web-app-capable) لا يفهمه ويفتح صفحة
  // خطأ. نستخدم كشف بسيط لمنصة المستخدم لاختيار الرابط المناسب.
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  if (isIOS) {
    window.location.href = `https://maps.apple.com/?q=${encodeURIComponent(label)}&ll=${lat},${lng}`;
  } else if (/Android/.test(navigator.userAgent)) {
    window.location.href = `geo:${lat},${lng}?q=${lat},${lng}(${encodeURIComponent(label)})`;
  } else {
    // سطح المكتب أو أي منصة أخرى: افتح خرائط جوجل في المتصفح
    window.open(`https://www.google.com/maps/search/?api=1&query=${lat},${lng}`, '_blank');
  }
};

export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // نصف قطر الأرض بالكيلومترات
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 100) / 100;
};

const toRad = (deg) => {
  return deg * (Math.PI / 180);
};