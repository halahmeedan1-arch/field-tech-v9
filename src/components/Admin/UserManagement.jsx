import React, { useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { Users, UserPlus, ShieldCheck, Wrench, Loader2, CheckCircle2, AlertCircle, X, MapPin, Trash2, Plus, Phone, Cable, Radio } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { ROLES } from '../../config/roles';
import { isFieldTechnician } from '../../utils/roleHelpers';

const UserManagement = () => {
  const { currentUser, accounts, createUser, deleteUser, updateUserCity, cities, addCity, deleteCity, cityMeta, setCityNetType } = useAuth();
  const { t, language } = useLanguage();
  const [formOpen, setFormOpen] = useState(false);
  const [cityFormOpen, setCityFormOpen] = useState(false);
  const [cityName, setCityName] = useState('');
  const [cityNetType, setCityNetTypeInput] = useState('fiber');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [roleId, setRoleId] = useState('field_technician');
  const [city, setCity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  if (!currentUser?.permissions?.canManageUsers) return <Navigate to="/" replace />;

  const techniciansByCity = useMemo(() => {
    const groups = {};
    accounts.filter((a) => isFieldTechnician(a) || a.roleId === 'supervisor').forEach((account) => {
      const key = account.city || t('unassignedCity');
      groups[key] = groups[key] || [];
      groups[key].push(account);
    });
    return groups;
  }, [accounts, t]);

  const resetForm = () => {
    setName(''); setUsername(''); setPhone(''); setPassword(''); setConfirmPassword('');
    setRoleId('field_technician'); setCity(''); setStatus(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault(); setStatus(null);
    if (!name || !username || !password || !confirmPassword || !city) {
      setStatus({ type: 'error', message: t('fillAllFields') }); return;
    }
    if (password !== confirmPassword) {
      setStatus({ type: 'error', message: t('passwordsMismatch') }); return;
    }
    setSubmitting(true);
    const result = await createUser({ name, username, password, roleId, city, phone });
    setSubmitting(false);
    if (!result.ok) {
      const message = result.error === 'taken' ? t('usernameTaken') : t('onlyManagerCanCreate');
      setStatus({ type: 'error', message }); return;
    }
    setStatus({ type: 'success', message: t('accountCreated') });
    setTimeout(() => { resetForm(); setFormOpen(false); }, 700);
  };

  const handleDelete = (account) => {
    if (account.id === currentUser.id) return;
    if (!window.confirm(`${t('deleteAccountConfirm')} ${account.name}?`)) return;
    deleteUser(account.id);
  };

  const handleAddCity = (e) => {
    e.preventDefault();
    const result = addCity(cityName, cityNetType);
    if (!result.ok) {
      setStatus({ type: 'error', message: result.error === 'taken' ? t('cityAlreadyExists') : t('fillAllFields') });
      return;
    }
    setCityName(''); setCityNetTypeInput('fiber'); setCityFormOpen(false);
    setStatus({ type: 'success', message: t('cityAdded') });
  };

  const toggleCityNetType = (cityItem) => {
    const current = cityMeta[cityItem] || 'fiber';
    setCityNetType(cityItem, current === 'fiber' ? 'wireless' : 'fiber');
  };

  const handleDeleteCity = (cityItem) => {
    if (!window.confirm(`${t('deleteCityConfirm')} ${cityItem}?`)) return;
    const result = deleteCity(cityItem);
    if (!result.ok && result.error === 'has-users') {
      setStatus({ type: 'error', message: t('cityHasTechnicians') });
    }
  };

  return (
    <div className="animate-fade-in space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Users className="w-6 h-6" style={{ color: 'var(--accent-400)' }} /> {t('accountsTitle')}
        </h2>
        {!formOpen && (
          <button onClick={() => setFormOpen(true)} className="btn-primary text-sm py-2 px-4 flex items-center gap-1.5">
            <UserPlus className="w-4 h-4" /> {t('addAccount')}
          </button>
        )}
      </div>

      {formOpen && (
        <form onSubmit={handleSubmit} className="glass-card-strong p-4 space-y-3 animate-slide-up">
          <div className="flex items-center justify-between mb-1">
            <h3 className="font-bold text-white text-sm">{t('addAccount')}</h3>
            <button type="button" onClick={() => { resetForm(); setFormOpen(false); }} className="w-7 h-7 rounded-full bg-slate-800/80 flex items-center justify-center text-slate-400 hover:text-white">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <input value={name} onChange={(e) => setName(e.target.value)} className="input-field" placeholder={t('fullName')} />
          <div className="grid grid-cols-2 gap-3">
            <input value={username} onChange={(e) => setUsername(e.target.value)} className="input-field" placeholder={t('username')} autoCapitalize="none" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" placeholder={t('phonePh')} dir="ltr" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="input-field" placeholder={t('password')} />
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="input-field" placeholder={t('confirmPassword')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={roleId} onChange={(e) => setRoleId(e.target.value)} className="input-field">
              {ROLES.filter((r) => r.baseRole === 'technician' || r.id === 'supervisor' || r.id === 'support_coordinator').map((role) => (
                <option key={role.id} value={role.id}>{language === 'ar' ? role.labelAr : role.labelEn}</option>
              ))}
            </select>
            <select value={city} onChange={(e) => setCity(e.target.value)} className="input-field">
              <option value="">{t('selectCity')}</option>
              {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          {status && (
            <div className={`flex items-center gap-1.5 text-xs rounded-lg px-3 py-2 border ${status.type === 'success' ? 'text-emerald-300 bg-emerald-950/40 border-emerald-900/60' : 'text-red-300 bg-red-950/40 border-red-900/60'}`}>
              {status.type === 'success' ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />} {status.message}
            </div>
          )}
          <button type="submit" disabled={submitting} className="btn-primary w-full flex items-center justify-center gap-2">
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />} {submitting ? t('creating') : t('create')}
          </button>
        </form>
      )}

      <div className="glass-card-strong p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-slate-200 flex items-center gap-2"><MapPin className="w-4 h-4" /> {t('citiesManagement')}</h3>
          <button onClick={() => setCityFormOpen((v) => !v)} className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1"><Plus className="w-3.5 h-3.5" /> {t('addCity')}</button>
        </div>
        {cityFormOpen && (
          <form onSubmit={handleAddCity} className="space-y-2">
            <div className="flex gap-2">
              <input value={cityName} onChange={(e) => setCityName(e.target.value)} className="input-field flex-1" placeholder={t('cityName')} />
              <button className="btn-primary px-4">{t('add')}</button>
            </div>
            <div className="flex gap-2">
              {[
                { id: 'fiber', label: t('netTypeFiber'), Icon: Cable },
                { id: 'wireless', label: t('netTypeWireless'), Icon: Radio },
              ].map((opt) => (
                <button
                  type="button"
                  key={opt.id}
                  onClick={() => setCityNetTypeInput(opt.id)}
                  className={`flex-1 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border transition-all ${
                    cityNetType === opt.id ? 'bg-indigo-500/15 border-indigo-400 text-indigo-200' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  <opt.Icon className="w-3.5 h-3.5" /> {opt.label}
                </button>
              ))}
            </div>
          </form>
        )}
        <div className="flex flex-wrap gap-2">
          {cities.map((c) => {
            const netType = cityMeta[c] || 'fiber';
            const NetIcon = netType === 'fiber' ? Cable : Radio;
            return (
              <div key={c} className="flex items-center gap-1.5 bg-slate-900/70 border border-slate-700 rounded-full px-3 py-1.5 text-xs text-slate-200">
                {c}
                <button
                  onClick={() => toggleCityNetType(c)}
                  className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full ${netType === 'fiber' ? 'text-indigo-300' : 'text-amber-300'}`}
                  title={netType === 'fiber' ? t('netTypeFiber') : t('netTypeWireless')}
                >
                  <NetIcon className="w-3 h-3" />
                </button>
                <button onClick={() => handleDeleteCity(c)} className="text-slate-500 hover:text-red-300" title={t('delete')}><Trash2 className="w-3 h-3" /></button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        {Object.entries(techniciansByCity).map(([cityLabel, techs]) => (
          <div key={cityLabel} className="space-y-2">
            <h3 className="text-sm font-bold text-slate-300 flex items-center gap-2"><MapPin className="w-4 h-4" /> {cityLabel} <span className="text-slate-500">({techs.length})</span></h3>
            {techs.map((account) => (
              <div key={account.id} className="glass-card p-3.5 flex items-center gap-3">
                <div className={`w-11 h-11 shrink-0 rounded-full bg-gradient-to-br ${account.avatarColor} flex items-center justify-center text-white font-bold text-sm`}>{account.initials}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-100 truncate">{account.name}</p>
                  <p className="text-xs text-slate-500 truncate">@{account.username} · {language === 'ar' ? account.badgeAr : account.badgeEn}</p>
                  {account.phone && (
                    <a href={`tel:${account.phone}`} className="text-[11px] text-emerald-300 flex items-center gap-1 mt-0.5" dir="ltr">
                      <Phone className="w-3 h-3" /> {account.phone}
                    </a>
                  )}
                  <select
                    value={account.city || ''}
                    onChange={(e) => updateUserCity(account.id, e.target.value)}
                    className="mt-1 bg-slate-900 border border-slate-700 rounded-lg text-[11px] text-slate-300 px-2 py-1"
                  >
                    <option value="">{t('unassignedCity')}</option>
                    {cities.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <button onClick={() => handleDelete(account)} className="w-9 h-9 rounded-lg border border-red-500/20 bg-red-500/10 text-red-300 flex items-center justify-center" title={t('deleteAccount')}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="glass-card p-3 text-xs text-slate-500 flex items-center gap-2">
        <ShieldCheck className="w-4 h-4" /> {t('managerOnlyActions')}
      </div>
    </div>
  );
};

export default UserManagement;
