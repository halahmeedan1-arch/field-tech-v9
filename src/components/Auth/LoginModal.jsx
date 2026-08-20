import React, { useState } from 'react';
import { LogIn, Zap, Eye, EyeOff, Languages, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';

const LoginModal = ({ onClose, dismissible = false }) => {
  const { login } = useAuth();
  const { t, language, toggleLanguage } = useLanguage();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loggingIn, setLoggingIn] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username || !password) return;
    setLoggingIn(true);
    setError('');
    const result = await login(username, password);
    setLoggingIn(false);
    if (!result.ok) {
      setError(t('invalidCredentials'));
      return;
    }
    if (onClose) onClose();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-surface-950/90 backdrop-blur-md" onClick={dismissible ? onClose : undefined} />

      <div className="relative w-full max-w-md glass-card-strong p-6 animate-bounce-in">
        <button
          type="button"
          onClick={toggleLanguage}
          className="absolute top-4 left-4 flex items-center gap-1 text-[11px] font-bold text-slate-400 hover:text-slate-200 border border-slate-700 rounded-full px-2.5 py-1"
        >
          <Languages className="w-3.5 h-3.5" />
          {language === 'ar' ? 'EN' : 'ع'}
        </button>

        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl flex items-center justify-center shadow-glow-accent"
               style={{ background: 'linear-gradient(135deg, var(--accent-500), var(--accent-700))' }}>
            <Zap className="w-8 h-8 text-white" />
          </div>
          <h2 className="text-xl font-extrabold text-white">{t('loginTitle')}</h2>
          <p className="text-slate-400 text-sm mt-1">{t('loginSubtitle')}</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-3 mb-2">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">{t('username')}</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="input-field"
              autoComplete="username"
              autoCapitalize="none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">{t('password')}</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input-field pl-10"
                autoComplete="current-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-1.5 text-red-300 text-xs bg-red-950/40 border border-red-900/60 rounded-lg px-3 py-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={!username || !password || loggingIn}
            className="btn-primary w-full flex items-center justify-center gap-2 mt-2"
          >
            <LogIn className="w-5 h-5" />
            {loggingIn ? t('loggingIn') : t('login')}
          </button>
        </form>

        <p className="text-center text-[11px] text-slate-500 mt-4">
          {t('demoHint')}: manager / Manager@123
        </p>
      </div>
    </div>
  );
};

export default LoginModal;
