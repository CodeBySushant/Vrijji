import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

/** Google's official button — their branding terms require their widget. */
function GoogleButton({ onCredential, onError }) {
  const box = useRef(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    if (!CLIENT_ID) { setState('off'); return; }
    let cancelled = false;

    const init = () => {
      if (cancelled || !window.google?.accounts?.id || !box.current) return;
      window.google.accounts.id.initialize({
        client_id: CLIENT_ID,
        callback: (resp) => {
          if (resp?.credential) onCredential(resp.credential);
          else onError?.('Google did not return a sign-in. Try again.');
        },
      });
      box.current.innerHTML = '';
      window.google.accounts.id.renderButton(box.current, {
        theme: 'outline', size: 'large', width: 340,
        text: 'continue_with', shape: 'rectangular', logo_alignment: 'center',
      });
      setState('ready');
    };

    if (window.google?.accounts?.id) { init(); return; }

    const existing = document.getElementById('gsi-script');
    if (existing) { existing.addEventListener('load', init); return; }

    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true; s.defer = true; s.id = 'gsi-script';
    s.onload = init;
    s.onerror = () => !cancelled && setState('off');
    document.head.appendChild(s);

    return () => { cancelled = true; };
  }, [onCredential, onError]);

  if (state === 'off') return null;
  return <div ref={box} className="gbtn" />;
}

function AuthShell({ mode }) {
  const isSignup = mode === 'signup';
  const { t } = useI18n();
  const { login, register, loginWithGoogle, googleEnabled, user } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const back = loc.state?.from || '/';

  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [showPw, setShowPw] = useState(false);

  useEffect(() => { if (user) nav(back, { replace: true }); }, [user, back, nav]);

  const set = (k) => (e) => setForm((p) => ({ ...p, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setBusy(true);
    try {
      if (isSignup) await register(form.name, form.email, form.password);
      else await login(form.email, form.password);
      nav(back, { replace: true });
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  const onGoogle = async (credential) => {
    setErr(''); setBusy(true);
    try {
      await loginWithGoogle(credential);
      nav(back, { replace: true });
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  const perks = [
    [t('auth.why1'), t('auth.why1b')],
    [t('auth.why2'), t('auth.why2b')],
    [t('auth.why3'), t('auth.why3b')],
    [t('auth.why4'), t('auth.why4b')],
  ];

  return (
    <main className="auth">
      {/* Form panel */}
      <div className="auth-panel">
        <Link to={back} className="auth-back">
          <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M9 2L4 7l5 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {t('common.back')}
        </Link>

        <div className="auth-inner">
          <Link to="/" className="logo">vrijji<i>.</i></Link>

          <span className="eyebrow">{isSignup ? t('auth.signup') : t('auth.signin')}</span>
          <h1 style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s3) 0 var(--s2)' }}>
            {isSignup ? t('auth.signupTitle') : t('auth.signinTitle')}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            {isSignup ? t('auth.signupLede') : t('auth.signinLede')}
          </p>

          <form onSubmit={submit} className="auth-form">
            {isSignup && (
              <div className="field step-in">
                <label htmlFor="a-name">{t('auth.name')}</label>
                <input id="a-name" value={form.name} onChange={set('name')}
                       autoComplete="name" placeholder="Ram Bahadur Thapa" />
              </div>
            )}

            <div className="field">
              <label htmlFor="a-email">{t('auth.email')}</label>
              <input id="a-email" type="email" value={form.email} onChange={set('email')}
                     autoComplete="email" placeholder="you@example.com" />
            </div>

            <div className="field">
              <label htmlFor="a-pw">{t('auth.password')}</label>
              <div className="pw-wrap">
                <input id="a-pw" type={showPw ? 'text' : 'password'}
                       value={form.password} onChange={set('password')}
                       autoComplete={isSignup ? 'new-password' : 'current-password'}
                       placeholder="••••••••" />
                <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)}>
                  {showPw ? t('auth.hide') : t('auth.show')}
                </button>
              </div>
              {isSignup && (
                <span className="dim" style={{ fontSize: 'var(--t-xs)', marginTop: 6, display: 'block' }}>
                  {t('auth.pwHint')}
                </span>
              )}
            </div>

            {err && <p className="auth-err" role="alert">{err}</p>}

            <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy ? t('auth.working') : isSignup ? t('auth.signup') : t('auth.signin')}
            </button>
          </form>

          {googleEnabled && CLIENT_ID && (
            <>
              <div className="auth-or"><span>{t('auth.or')}</span></div>
              <GoogleButton onCredential={onGoogle} onError={setErr} />
            </>
          )}

          <p className="auth-switch">
            {isSignup ? t('auth.hasAccount') : t('auth.noAccount')}{' '}
            <Link to={isSignup ? '/login' : '/signup'} state={{ from: back }} className="auth-link">
              {isSignup ? t('auth.signinInstead') : t('auth.createOne')}
            </Link>
          </p>
        </div>
      </div>

      {/* Story panel */}
      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-aside-inner">
          <span className="eyebrow" style={{ color: '#7FD4A0' }}>{t('auth.whyEyebrow')}</span>
          <h2 style={{ fontSize: 'clamp(1.5rem,2.4vw,2rem)', margin: 'var(--s4) 0 var(--s5)', maxWidth: '20ch' }}>
            {t('auth.whyTitle')}
          </h2>
          <ul className="auth-list">
            {perks.map(([b, s]) => <li key={b}><b>{b}</b><span>{s}</span></li>)}
          </ul>

          <div className="auth-receipt">
            <div className="rr"><span>{t('r.goods')}</span><i /><span>Rs 1,990</span></div>
            <div className="rr"><span>{t('r.freight')}</span><i /><b>{t('r.pending')}</b></div>
            <div className="rr"><span>{t('r.duty')}</span><i /><b>{t('r.pending')}</b></div>
            <div className="rt"><span>{t('r.total')}</span><span>Rs 1,990</span></div>
          </div>
        </div>
      </aside>
    </main>
  );
}

export const Login = () => <AuthShell mode="login" />;
export const Signup = () => <AuthShell mode="signup" />;
