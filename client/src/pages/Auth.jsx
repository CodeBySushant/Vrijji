import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

/** Renders Google's official button. Google requires their own widget —
 *  a custom button is against their branding terms. */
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
  return <div ref={box} className="gbtn" aria-label="Sign in with Google" />;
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
    } catch (e2) {
      setErr(e2.message);
      setBusy(false);
    }
  };

  const onGoogle = async (credential) => {
    setErr(''); setBusy(true);
    try {
      await loginWithGoogle(credential);
      nav(back, { replace: true });
    } catch (e2) { setErr(e2.message); setBusy(false); }
  };

  return (
    <main className="auth">
      {/* Left: the form */}
      <div className="auth-panel">
        <div className="auth-inner">
          <Link to="/" className="logo" style={{ marginBottom: 'var(--s6)' }}>vrijji<i>.</i></Link>

          <span className="eyebrow">{isSignup ? t('auth.signup') : t('auth.signin')}</span>
          <h1 style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s3) 0 var(--s2)' }}>
            {isSignup ? t('auth.signupTitle') : t('auth.signinTitle')}
          </h1>
          <p className="muted" style={{ marginBottom: 'var(--s5)' }}>
            {isSignup ? t('auth.signupLede') : t('auth.signinLede')}
          </p>

          <form onSubmit={submit} className="stack">
            {isSignup && (
              <div className="field">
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
                <button type="button" className="pw-toggle" onClick={() => setShowPw((v) => !v)}
                        aria-label={showPw ? 'Hide password' : 'Show password'}>
                  {showPw ? 'hide' : 'show'}
                </button>
              </div>
              {isSignup && <span className="dim" style={{ fontSize: 'var(--t-xs)' }}>{t('auth.pwHint')}</span>}
            </div>

            {err && <p className="auth-err" role="alert">{err}</p>}

            <button className="btn btn-primary btn-block btn-lg" disabled={busy}>
              {busy ? t('auth.working') : isSignup ? t('auth.signup') : t('auth.signin')}
            </button>
          </form>

          {googleEnabled && CLIENT_ID ? (
            <>
              <div className="auth-or"><span>{t('auth.or')}</span></div>
              <GoogleButton onCredential={onGoogle} onError={setErr} />
            </>
          ) : (
            <p className="dim" style={{ fontSize: 'var(--t-xs)', marginTop: 'var(--s4)' }}>
              {t('auth.googleOff')}
            </p>
          )}

          <p className="muted" style={{ marginTop: 'var(--s5)', fontSize: 'var(--t-sm)' }}>
            {isSignup ? t('auth.hasAccount') : t('auth.noAccount')}{' '}
            <Link to={isSignup ? '/login' : '/signup'} state={{ from: back }} className="auth-link">
              {isSignup ? t('auth.signinInstead') : t('auth.createOne')}
            </Link>
          </p>
        </div>
      </div>

      {/* Right: the reason to bother making an account */}
      <aside className="auth-aside">
        <div className="auth-aside-inner">
          <span className="eyebrow" style={{ color: '#7FD4A0' }}>Why an account helps</span>
          <h2 style={{ fontSize: 'clamp(1.5rem,2.6vw,2.1rem)', margin: 'var(--s4) 0 var(--s5)', maxWidth: '18ch' }}>
            Order once. Never type your ward number again.
          </h2>
          <ul className="auth-list">
            <li><b>Your garage</b><span>Save every vehicle so parts are pre-filtered to fit.</span></li>
            <li><b>Your address</b><span>Province, district, ward and tole, kept for next time.</span></li>
            <li><b>Your orders</b><span>Track the India leg and the Nepal leg in one place.</span></li>
            <li><b>Faster reorders</b><span>Filters and oil come around again. Buy them in two taps.</span></li>
          </ul>
        </div>
      </aside>

      <AuthStyles />
    </main>
  );
}

export const Login = () => <AuthShell mode="login" />;
export const Signup = () => <AuthShell mode="signup" />;

function AuthStyles() {
  return (
    <style>{`
      .auth {
        display: grid;
        grid-template-columns: 1fr 1fr;
        min-height: calc(100vh - 68px);
      }
      .auth-panel { display: grid; place-items: center; padding: var(--s7) var(--s5); }
      .auth-inner { width: 100%; max-width: 380px; }

      .pw-wrap { position: relative; }
      .pw-wrap input { padding-right: 62px; }
      .pw-toggle {
        position: absolute; right: 10px; top: 50%; transform: translateY(-50%);
        background: none; border: 0; cursor: pointer;
        font-family: var(--mono); font-size: var(--t-xs); color: var(--ink-3);
        padding: 4px 6px; letter-spacing: .04em;
      }
      .pw-toggle:hover { color: var(--green); }

      .auth-err {
        font-size: var(--t-sm); color: var(--red);
        background: #FBECEB; border: 1px solid #F0CFCC;
        border-radius: var(--r-md); padding: 10px var(--s3); margin: 0;
      }

      .auth-or {
        display: flex; align-items: center; gap: var(--s3);
        margin: var(--s5) 0 var(--s4);
        font-family: var(--mono); font-size: var(--t-xs); color: var(--ink-3);
      }
      .auth-or::before, .auth-or::after {
        content: ''; flex: 1; height: 1px; background: var(--line);
      }
      .gbtn { display: flex; justify-content: center; min-height: 44px; }

      .auth-link { color: var(--green); font-weight: 500; }
      .auth-link:hover { text-decoration: underline; }

      .auth-aside { background: var(--ink); color: #fff; display: grid; place-items: center; padding: var(--s7) var(--s6); }
      .auth-aside-inner { max-width: 400px; }
      .auth-aside h2 { color: #fff; }
      .auth-list { list-style: none; padding: 0; margin: 0; display: grid; gap: var(--s4); }
      .auth-list li { display: grid; gap: 3px; padding-left: var(--s4); position: relative; }
      .auth-list li::before {
        content: ''; position: absolute; left: 0; top: 9px;
        width: 8px; height: 1.5px; background: #7FD4A0;
      }
      .auth-list b { font-family: var(--display); font-weight: 600; font-size: var(--t-sm); letter-spacing: -.02em; }
      .auth-list span { font-size: var(--t-sm); color: #B9BFB9; }

      @media (max-width: 860px) {
        .auth { grid-template-columns: 1fr; min-height: 0; }
        .auth-panel { padding: var(--s6) var(--s4); }
        .auth-aside { padding: var(--s6) var(--s4) var(--s7); }
      }
    `}</style>
  );
}
