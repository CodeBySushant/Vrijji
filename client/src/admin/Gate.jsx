import { useState } from 'react';
import { adminApi } from './api';
import './admin.css';

export default function Gate({ onSignedIn }) {
  const [key, setKey] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (!key.trim()) return;
    setBusy(true); setErr('');
    try {
      await adminApi.signIn(key.trim());
      onSignedIn();
    } catch (e2) {
      setErr(e2.unauthorised ? 'That passcode is not right.' : e2.message);
      setBusy(false);
    }
  };

  return (
    <div className="a-gate">
      <form className="a-gate-card" onSubmit={submit}>
        <span className="a-logo">vrijji<i>.</i></span>
        <span className="a-gate-tag">Operations panel</span>
        <p className="a-gate-note">
          Restricted. Customer names, phone numbers and delivery addresses sit
          behind this screen.
        </p>

        <label className="a-field" style={{ marginTop: 28 }}>
          <span className="a-field-label">Passcode</span>
          <input type="password" value={key} autoFocus autoComplete="off"
                 onChange={(e) => setKey(e.target.value)} placeholder="••••••••" />
        </label>

        {err && <p className="a-gate-err">{err}</p>}

        <button className="a-btn a-btn-primary" style={{ width: '100%', marginTop: 16 }}
                disabled={busy}>
          {busy ? 'Checking…' : 'Enter'}
        </button>
      </form>
    </div>
  );
}
