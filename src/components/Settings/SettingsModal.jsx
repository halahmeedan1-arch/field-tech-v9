import React, { useState } from 'react';
import { X, Check, Languages, Palette, Sparkles, User, KeyRound, Loader2, CheckCircle2, AlertCircle, Phone } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme, ACCENT_PALETTES, ORB_THEMES } from '../../context/ThemeContext';

const SettingsModal = ({ onClose }) => {
  const { currentUser, updateProfile, changePassword } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const { accentId, setAccent, orbThemeId, setOrbTheme } = useTheme();

  const [name, setName] = useState(currentUser?.name || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null); // { type: 'success' | 'error', message }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);

    if ((name && name !== currentUser.name) || phone !== (currentUser.phone || '')) {
      updateProfile({ name, phone });
    }

    if (newPassword) {
      if (!currentPassword) {
        setStatus({ type: 'error', message: t('wrongCurrentPassword') });
        setSaving(false);
        return;
      }
      const result = await changePassword(currentPassword, newPassword);
      if (!result.ok) {
        setStatus({ type: 'error', message: t('wrongCurrentPassword') });
        setSaving(false);
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
    }

    setStatus({ type: 'success', message: t('saved') });
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-surface-950/90 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-md glass-card-strong p-6 animate-bounce-in max-h-[88vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Sparkles className="w-5 h-5" style={{ color: 'var(--accent-400)' }} />
            {t('settingsTitle')}
          </h2>
          <button onClick={onClose} className="w-8 h-8 rounded-full bg-slate-800/80 flex items-center justify-center text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          {/* اللغة */}
          <div>
            <p className="text-xs font-bold text-slate-400 mb-2 flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5" />
              {t('language')}
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'ar', label: 'العربية' },
                { id: 'en', label: 'English' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`py-2.5 rounded-xl text-sm font-semibold border transition-all ${
                    language === opt.id
                      ? 'text-white'
                      : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:border-slate-600'
                  }`}
                  style={
                    language === opt.id
                      ? { borderColor: 'var(--accent-500)', background: 'rgba(var(--accent-glow), 0.15)' }
                      : undefined
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* لون التطبيق */}
          <div>
            <p className="text-xs font-bold text-slate-400 mb-2 flex items-center gap-1.5">
              <Palette className="w-3.5 h-3.5" />
              {t('accentColor')}
            </p>
            <div className="grid grid-cols-4 gap-3">
              {Object.values(ACCENT_PALETTES).map((palette) => (
                <button
                  key={palette.id}
                  type="button"
                  onClick={() => setAccent(palette.id)}
                  title={language === 'ar' ? palette.nameAr : palette.nameEn}
                  className="flex flex-col items-center gap-1"
                >
                  <span
                    className="w-9 h-9 rounded-full flex items-center justify-center border-2 transition-all"
                    style={{
                      background: palette.swatch,
                      borderColor: accentId === palette.id ? '#fff' : 'transparent',
                      boxShadow: accentId === palette.id ? `0 0 0 2px ${palette.swatch}` : 'none',
                    }}
                  >
                    {accentId === palette.id && <Check className="w-4 h-4 text-white" />}
                  </span>
                  <span className="text-[10px] text-slate-400 truncate w-full text-center">
                    {language === 'ar' ? palette.nameAr : palette.nameEn}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* ألوان الخلفية المتحركة */}
          <div>
            <p className="text-xs font-bold text-slate-400 mb-2 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              {t('orbTheme')}
            </p>
            <div className="space-y-2">
              {Object.values(ORB_THEMES).map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => setOrbTheme(theme.id)}
                  className={`w-full flex items-center gap-3 p-2.5 rounded-xl border transition-all ${
                    orbThemeId === theme.id ? 'border-white/60' : 'border-slate-700 hover:border-slate-600'
                  }`}
                  style={orbThemeId === theme.id ? { background: 'rgba(255,255,255,0.05)' } : undefined}
                >
                  <div className="flex -space-x-1.5 rtl:space-x-reverse">
                    {theme.colors.map((c, i) => (
                      <span
                        key={i}
                        className="w-5 h-5 rounded-full border border-slate-950"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                  <span className="text-sm text-slate-200 flex-1 text-right">
                    {language === 'ar' ? theme.nameAr : theme.nameEn}
                  </span>
                  {orbThemeId === theme.id && <Check className="w-4 h-4 text-white shrink-0" />}
                </button>
              ))}
            </div>
          </div>

          {/* معلومات الحساب */}
          <div>
            <p className="text-xs font-bold text-slate-400 mb-2 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" />
              {t('accountInfo')}
            </p>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-field mb-2"
              placeholder={t('fullName')}
            />
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-field"
              placeholder={t('phonePh')}
              dir="ltr"
            />
            <p className="text-[11px] text-slate-500 mt-1.5 flex items-center gap-1"><Phone className="w-3 h-3" /> {t('phoneHint')}</p>
          </div>

          {/* تغيير كلمة المرور */}
          <div>
            <p className="text-xs font-bold text-slate-400 mb-2 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" />
              {t('changePassword')}
            </p>
            <div className="space-y-2">
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="input-field"
                placeholder={t('currentPassword')}
                autoComplete="current-password"
              />
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field"
                placeholder={t('newPassword')}
                autoComplete="new-password"
              />
            </div>
          </div>

          {status && (
            <div
              className={`flex items-center gap-1.5 text-xs rounded-lg px-3 py-2 border ${
                status.type === 'success'
                  ? 'text-emerald-300 bg-emerald-950/40 border-emerald-900/60'
                  : 'text-red-300 bg-red-950/40 border-red-900/60'
              }`}
            >
              {status.type === 'success' ? <CheckCircle2 className="w-3.5 h-3.5 shrink-0" /> : <AlertCircle className="w-3.5 h-3.5 shrink-0" />}
              {status.message}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button type="button" onClick={onClose} className="btn-secondary">
              {t('close')}
            </button>
            <button type="submit" disabled={saving} className="btn-primary flex items-center justify-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {t('save')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SettingsModal;
