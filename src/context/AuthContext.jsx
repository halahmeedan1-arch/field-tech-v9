import React, { createContext, useContext, useState, useEffect } from 'react';
import { hashPassword, verifyPassword, normalizeUsername } from '../utils/authUtils';
import { getRoleById, pickAvatarColor, initialsFromName } from '../config/roles';

// نظام مصادقة حقيقي (اسم مستخدم + كلمة مرور) يعمل بالكامل محليًا داخل المتصفح.
// جميع الحسابات تُخزَّن في localStorage، وكلمات المرور تُحفظ كتجزئة (hash) وليست نصًا صريحًا.
// الحساب الوحيد القادر على إنشاء حسابات جديدة هو صاحب رتبة "مدير الصيانة الميدانية".

const USERS_KEY = 'fieldtech_users_v1';
const SESSION_KEY = 'fieldtech_session_v1';
const CITIES_KEY = 'fieldtech_cities_v1';
const CITY_META_KEY = 'fieldtech_city_meta_v1';
const DEFAULT_CITIES = ['رام الله', 'نابلس', 'الخليل', 'بيت لحم', 'جنين'];
export const NET_TYPES = ['fiber', 'wireless'];

const seedDefaultUsers = async () => {
  const managerPasswordHash = await hashPassword('Manager@123');
  const techPasswordHash = await hashPassword('Tech@123');
  return [
    {
      id: 'admin-1',
      username: 'manager',
      passwordHash: managerPasswordHash,
      name: 'Reem Al-Mudeer',
      roleId: 'manager',
      zone: 'Central Management',
      city: '',
      avatarColor: pickAvatarColor('admin-1'),
      initials: initialsFromName('Reem Al-Mudeer'),
    },
    {
      id: 'tech-1',
      username: 'khalid',
      passwordHash: techPasswordHash,
      name: 'Khalid Al-Fanni',
      roleId: 'senior_technician',
      zone: 'North Riyadh',
      city: 'رام الله',
      avatarColor: pickAvatarColor('tech-1'),
      initials: initialsFromName('Khalid Al-Fanni'),
    },
    {
      id: 'tech-2',
      username: 'salman',
      passwordHash: techPasswordHash,
      name: 'Salman Al-Qahtani',
      roleId: 'field_technician',
      zone: 'East Riyadh',
      city: 'نابلس',
      avatarColor: pickAvatarColor('tech-2'),
      initials: initialsFromName('Salman Al-Qahtani'),
    },
  ];
};

const loadUsers = async () => {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) {
    console.error('Failed to read users store', e);
  }
  const seeded = await seedDefaultUsers();
  localStorage.setItem(USERS_KEY, JSON.stringify(seeded));
  return seeded;
};

const saveUsers = (users) => localStorage.setItem(USERS_KEY, JSON.stringify(users));
const loadCities = () => {
  try {
    const raw = localStorage.getItem(CITIES_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed) && parsed.length) return parsed;
  } catch (e) {
    console.error('Failed to read cities store', e);
  }
  localStorage.setItem(CITIES_KEY, JSON.stringify(DEFAULT_CITIES));
  return DEFAULT_CITIES;
};
const saveCities = (cities) => localStorage.setItem(CITIES_KEY, JSON.stringify(cities));

const loadCityMeta = () => {
  try {
    const raw = localStorage.getItem(CITY_META_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === 'object') return parsed;
  } catch (e) {
    console.error('Failed to read city meta store', e);
  }
  return {};
};
const saveCityMeta = (meta) => localStorage.setItem(CITY_META_KEY, JSON.stringify(meta));

const decorate = (record) => {
  if (!record) return null;
  const role = getRoleById(record.roleId);
  return {
    id: record.id,
    username: record.username,
    name: record.name,
    zone: record.zone,
    city: record.city || '',
    phone: record.phone || '',
    avatarColor: record.avatarColor,
    initials: record.initials,
    roleId: role.id,
    role: role.baseRole, // 'admin' | 'technician' | 'coordinator' — يقود التوجيه العام في التطبيق فقط
    // (لا يُستخدم لتحديد الصلاحيات الدقيقة — لذلك راجع src/utils/roleHelpers.js و
    // src/config/permissions.js لأي تحقق من نوع الفني/الصلاحيات الفعلية)
    title: role.labelAr,
    titleEn: role.labelEn,
    badgeAr: role.badgeAr,
    badgeEn: role.badgeEn,
    permissions: role.permissions,
  };
};

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [users, setUsers] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [cities, setCities] = useState([]);
  const [cityMeta, setCityMeta] = useState({});

  useEffect(() => {
    (async () => {
      const loaded = await loadUsers();
      setUsers(loaded.map((u) => ({ ...u, city: u.city || '', phone: u.phone || '' })));
      setCities(loadCities());
      setCityMeta(loadCityMeta());
      try {
        const sessionId = localStorage.getItem(SESSION_KEY);
        if (sessionId) {
          const match = loaded.find((u) => u.id === sessionId);
          if (match) setCurrentUser(decorate(match));
        }
      } catch (e) {
        console.error('Failed to restore session', e);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const login = async (username, password) => {
    const uname = normalizeUsername(username);
    const record = users.find((u) => normalizeUsername(u.username) === uname);
    if (!record) return { ok: false, error: 'invalid' };
    const valid = await verifyPassword(password, record.passwordHash);
    if (!valid) return { ok: false, error: 'invalid' };
    setCurrentUser(decorate(record));
    localStorage.setItem(SESSION_KEY, record.id);
    return { ok: true };
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem(SESSION_KEY);
  };

  // إنشاء حساب جديد — متاح فقط لمن يملك صلاحية canManageUsers (المدير)
  const createUser = async ({ name, username, password, roleId, city, phone }) => {
    if (!currentUser?.permissions?.canManageUsers) {
      return { ok: false, error: 'forbidden' };
    }
    const uname = normalizeUsername(username);
    if (!name || !uname || !password || !roleId) {
      return { ok: false, error: 'missing' };
    }
    if (users.some((u) => normalizeUsername(u.username) === uname)) {
      return { ok: false, error: 'taken' };
    }
    const passwordHash = await hashPassword(password);
    const id = `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const record = {
      id,
      username: uname,
      passwordHash,
      name,
      roleId,
      zone: '',
      city: city || '',
      phone: phone || '',
      avatarColor: pickAvatarColor(id),
      initials: initialsFromName(name),
    };
    const nextUsers = [...users, record];
    setUsers(nextUsers);
    saveUsers(nextUsers);
    return { ok: true, user: decorate(record) };
  };

  const updateUserCity = (userId, city) => {
    if (!currentUser?.permissions?.canManageUsers) return { ok: false, error: 'forbidden' };
    const nextUsers = users.map((u) => (u.id === userId ? { ...u, city: city || '' } : u));
    setUsers(nextUsers);
    saveUsers(nextUsers);
    return { ok: true };
  };

  const deleteUser = (userId) => {
    if (!currentUser?.permissions?.canManageUsers || userId === currentUser.id) {
      return { ok: false, error: 'forbidden' };
    }
    const target = users.find((u) => u.id === userId);
    if (!target) return { ok: false, error: 'not-found' };
    const nextUsers = users.filter((u) => u.id !== userId);
    setUsers(nextUsers);
    saveUsers(nextUsers);
    return { ok: true };
  };

  const addCity = (name, netType) => {
    if (!currentUser?.permissions?.canManageUsers) return { ok: false, error: 'forbidden' };
    const city = String(name || '').trim();
    if (!city) return { ok: false, error: 'missing' };
    if (cities.some((c) => c.toLowerCase() === city.toLowerCase())) return { ok: false, error: 'taken' };
    const next = [...cities, city];
    setCities(next);
    saveCities(next);
    const nextMeta = { ...cityMeta, [city]: NET_TYPES.includes(netType) ? netType : 'fiber' };
    setCityMeta(nextMeta);
    saveCityMeta(nextMeta);
    return { ok: true, city };
  };

  const deleteCity = (city) => {
    if (!currentUser?.permissions?.canManageUsers) return { ok: false, error: 'forbidden' };
    if (users.some((u) => u.city === city)) return { ok: false, error: 'has-users' };
    const next = cities.filter((c) => c !== city);
    setCities(next);
    saveCities(next);
    const nextMeta = { ...cityMeta };
    delete nextMeta[city];
    setCityMeta(nextMeta);
    saveCityMeta(nextMeta);
    return { ok: true };
  };

  const setCityNetType = (city, netType) => {
    if (!currentUser?.permissions?.canManageUsers) return { ok: false, error: 'forbidden' };
    if (!NET_TYPES.includes(netType)) return { ok: false, error: 'invalid' };
    const nextMeta = { ...cityMeta, [city]: netType };
    setCityMeta(nextMeta);
    saveCityMeta(nextMeta);
    return { ok: true };
  };

  const getCityNetType = (city) => cityMeta[city] || 'fiber';

  const changePassword = async (currentPassword, newPassword) => {
    if (!currentUser) return { ok: false, error: 'no-session' };
    const record = users.find((u) => u.id === currentUser.id);
    if (!record) return { ok: false, error: 'no-session' };
    const valid = await verifyPassword(currentPassword, record.passwordHash);
    if (!valid) return { ok: false, error: 'wrong-password' };
    const passwordHash = await hashPassword(newPassword);
    const nextUsers = users.map((u) => (u.id === record.id ? { ...u, passwordHash } : u));
    setUsers(nextUsers);
    saveUsers(nextUsers);
    return { ok: true };
  };

  const updateProfile = ({ name, phone }) => {
    if (!currentUser) return { ok: false };
    const nextUsers = users.map((u) =>
      u.id === currentUser.id
        ? {
            ...u,
            name: name || u.name,
            initials: initialsFromName(name || u.name),
            phone: phone !== undefined ? phone : u.phone,
          }
        : u
    );
    setUsers(nextUsers);
    saveUsers(nextUsers);
    setCurrentUser(decorate(nextUsers.find((u) => u.id === currentUser.id)));
    return { ok: true };
  };

  const allAccounts = users.map(decorate);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        ready,
        login,
        logout,
        createUser,
        deleteUser,
        updateUserCity,
        cities,
        addCity,
        deleteCity,
        cityMeta,
        setCityNetType,
        getCityNetType,
        changePassword,
        updateProfile,
        accounts: allAccounts,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
