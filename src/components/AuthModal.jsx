import React, { useEffect, useState } from 'react';
import { api, setAuthToken } from '../services/api.js';

export function AuthModal({ open, initialMode = 'login', onClose, onAuthenticated }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [adminStatus, setAdminStatus] = useState(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (open && mode === 'admin') {
      api
        .adminStatus()
        .then(setAdminStatus)
        .catch(() => setAdminStatus({ configured: false, envPasscodeMode: false }));
    }
  }, [open, mode]);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'register') {
      if (name.trim().length < 2) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
    } else if (mode === 'admin' && adminStatus && !adminStatus.configured) {
      if (name.trim().length < 2) {
        setError('Please enter an admin name.');
        return;
      }
      if (password.length < 8) {
        setError('Admin password must be at least 8 characters.');
        return;
      }
    }

    setLoading(true);
    try {
      let res;
      if (mode === 'login') {
        res = await api.login({ email, password });
      } else if (mode === 'register') {
        res = await api.register({ name, email, password, phone });
      } else if (adminStatus && !adminStatus.configured) {
        res = await api.adminBootstrap({ name, email, password });
      } else {
        res = await api.adminLogin({
          email: adminStatus?.envPasscodeMode ? undefined : email,
          password,
        });
      }

      setAuthToken(res.token);
      setPassword('');
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="s-modal-backdrop" onClick={onClose}>
      <div className="s-modal s-modal-sm" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Account sign in">
        <div className="s-modal-head">
          <div>
            <p className="mono s-kicker">Stride Account</p>
            <h2 className="disp s-modal-title">
              {mode === 'login' ? 'CUSTOMER LOGIN' : mode === 'register' ? 'JOIN STRIDE' : adminStatus && !adminStatus.configured ? 'SETUP ADMIN' : 'ADMIN ACCESS'}
            </h2>
          </div>
          <button type="button" className="s-close" onClick={onClose} aria-label="Close modal">
            ×
          </button>
        </div>

        <div className="s-tabs" role="tablist">
          <button type="button" className={`s-tab ${mode === 'login' ? 'active' : ''}`} onClick={() => { setMode('login'); setError(''); }}>
            Sign In
          </button>
          <button type="button" className={`s-tab ${mode === 'register' ? 'active' : ''}`} onClick={() => { setMode('register'); setError(''); }}>
            Register
          </button>
          <button type="button" className={`s-tab ${mode === 'admin' ? 'active' : ''}`} onClick={() => { setMode('admin'); setError(''); }}>
            Admin
          </button>
        </div>

        {mode === 'admin' && adminStatus && !adminStatus.configured && (
          <div className="s-notice">
            First-run setup: claim the store admin account below. Once created, this setup locks automatically.
          </div>
        )}

        {error && <div className="s-error" role="alert">{error}</div>}

        <form onSubmit={handleSubmit} className="s-form">
          {(mode === 'register' || (mode === 'admin' && adminStatus && !adminStatus.configured)) && (
            <label className="s-field">
              <span className="mono s-label">Full Name</span>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                className="s-input"
              />
            </label>
          )}

          {!(mode === 'admin' && adminStatus?.envPasscodeMode) && (
            <label className="s-field">
              <span className="mono s-label">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@example.com"
                className="s-input"
              />
            </label>
          )}

          {mode === 'register' && (
            <label className="s-field">
              <span className="mono s-label">Phone (optional)</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1 555 014 8820"
                className="s-input"
              />
            </label>
          )}

          <label className="s-field">
            <span className="mono s-label">
              {mode === 'admin' && adminStatus?.envPasscodeMode ? 'Admin Passcode' : 'Password'}
            </span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 6 characters' : 'Enter password'}
              className="s-input"
            />
          </label>

          <button type="submit" disabled={loading} className="s-btn-primary">
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : mode === 'register'
                  ? 'Create Customer Account'
                  : adminStatus && !adminStatus.configured
                    ? 'Claim Admin Account'
                    : 'Sign In as Admin'}
          </button>
        </form>
      </div>
    </div>
  );
}
