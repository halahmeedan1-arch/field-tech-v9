// أدوات مصادقة بسيطة تعمل بالكامل داخل المتصفح (لا يوجد خادم حقيقي).
// نستخدم SubtleCrypto لتجزئة كلمات المرور بدل تخزينها كنص صريح.

export const hashPassword = async (password, salt = 'fieldtech-salt') => {
  const enc = new TextEncoder();
  const data = enc.encode(`${salt}:${password}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
};

export const verifyPassword = async (password, hash) => {
  const computed = await hashPassword(password);
  return computed === hash;
};

export const normalizeUsername = (username) => String(username || '').trim().toLowerCase();
