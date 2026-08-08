// Shared primitives for the panel. Deliberately plain: dense tables, hairline
// rules, mono for anything numeric. Same tokens as the storefront.

import { useEffect, useRef, useState } from 'react';

export const npr = (n) => 'Rs ' + Math.round(Number(n) || 0).toLocaleString('en-IN');
export const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');

export function kg(n) {
  const v = Number(n);
  if (!Number.isFinite(v) || v <= 0) return '—';
  return v.toFixed(2) + ' kg';
}

/** Relative age, the way an ops person reads a queue. */
export function age(hours) {
  const h = Number(hours) || 0;
  if (h < 1) return Math.max(1, Math.round(h * 60)) + 'm';
  if (h < 48) return Math.round(h) + 'h';
  return Math.round(h / 24) + 'd';
}

export function when(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit',
  });
}

/* ---------- Section heading ---------- */
export function Head({ label, title, children }) {
  return (
    <div className="a-head">
      <div>
        <span className="a-eyebrow">{label}</span>
        <h1>{title}</h1>
      </div>
      {children && <div className="a-head-actions">{children}</div>}
    </div>
  );
}

/* ---------- Status chip ---------- */
const TONE = {
  PLACED: 'wait', PROCURING: 'work', SUPPLIER_SHIPPED: 'work', AT_HUB: 'good',
  CANCELLED: 'bad', PENDING: 'wait', EXPORT_READY: 'work', IN_TRANSIT: 'work',
  CUSTOMS: 'warn', OUT_FOR_DELIVERY: 'work', DELIVERED: 'good',
  REFUSED: 'bad', FAILED: 'bad',
};

export const label = (s) => String(s || '').replace(/_/g, ' ').toLowerCase();

export function Chip({ status, children }) {
  const tone = TONE[status] || 'wait';
  return <span className={'a-chip a-chip-' + tone}>{children || label(status)}</span>;
}

/* ---------- Metric tile ---------- */
export function Metric({ label: l, value, sub, tone }) {
  return (
    <div className={'a-metric' + (tone ? ' a-metric-' + tone : '')}>
      <span className="a-metric-label">{l}</span>
      <span className="a-metric-value">{value}</span>
      {sub && <span className="a-metric-sub">{sub}</span>}
    </div>
  );
}

/* ---------- Bar series: 14-day order volume ---------- */
export function Bars({ data, height = 64 }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="a-bars" style={{ height }}>
      {data.map((d) => (
        <div key={d.day} className="a-bar-slot" title={`${d.day} · ${d.count}`}>
          <div
            className={'a-bar' + (d.count === 0 ? ' a-bar-zero' : '')}
            style={{ height: Math.max(2, (d.count / max) * height) + 'px' }}
          />
        </div>
      ))}
    </div>
  );
}

/* ---------- Horizontal split ---------- */
export function Split({ rows, unit = '' }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="a-split">
      {rows.map((r) => (
        <div key={r.key} className="a-split-row">
          <span className="a-split-key">{r.key}</span>
          <span className="a-split-track">
            <span className="a-split-fill" style={{ width: (r.value / max) * 100 + '%' }} />
          </span>
          <span className="a-split-val">{r.value}{unit}</span>
        </div>
      ))}
    </div>
  );
}

/* ---------- Table ---------- */
export function Table({ cols, children, empty }) {
  return (
    <div className="a-table-wrap">
      <table className="a-table">
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c.key || c} style={c.width ? { width: c.width } : undefined}
                  className={c.align === 'right' ? 'right' : undefined}>
                {c.label ?? c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
      {empty && <p className="a-empty">{empty}</p>}
    </div>
  );
}

/* ---------- Panel ---------- */
export function Panel({ label: l, children, actions, flush }) {
  return (
    <section className="a-panel">
      {(l || actions) && (
        <header className="a-panel-head">
          {l && <span className="a-eyebrow">{l}</span>}
          {actions}
        </header>
      )}
      <div className={flush ? '' : 'a-panel-body'}>{children}</div>
    </section>
  );
}

/* ---------- Drawer: order detail slides in over the queue ---------- */
export function Drawer({ open, onClose, title, sub, children, footer }) {
  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', esc);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="a-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="a-drawer" role="dialog" aria-label={title}>
        <header className="a-drawer-head">
          <div>
            <h2 className="mono">{title}</h2>
            {sub && <span className="a-drawer-sub">{sub}</span>}
          </div>
          <button className="a-x" onClick={onClose} aria-label="Close">✕</button>
        </header>
        <div className="a-drawer-body">{children}</div>
        {footer && <footer className="a-drawer-foot">{footer}</footer>}
      </aside>
    </div>
  );
}

/* ---------- Field ---------- */
export function Field({ label: l, hint, children }) {
  return (
    <label className="a-field">
      <span className="a-field-label">{l}</span>
      {children}
      {hint && <span className="a-field-hint">{hint}</span>}
    </label>
  );
}

/* ---------- Toggle ---------- */
export function Toggle({ on, onChange, label: l }) {
  return (
    <button type="button" className={'a-toggle' + (on ? ' on' : '')}
            onClick={() => onChange(!on)} aria-pressed={on}>
      <span className="a-toggle-track"><span className="a-toggle-knob" /></span>
      <span className="a-toggle-label">{l}</span>
    </button>
  );
}

/* ---------- Toast ---------- */
export function useToast() {
  const [msg, setMsg] = useState(null);
  const timer = useRef();
  const show = (text, tone = 'good') => {
    clearTimeout(timer.current);
    setMsg({ text, tone });
    timer.current = setTimeout(() => setMsg(null), 3200);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const node = msg ? <div className={'a-toast a-toast-' + msg.tone}>{msg.text}</div> : null;
  return [node, show];
}

/* ---------- Async wrapper: one place for loading and error states ---------- */
export function Loader({ loading, error, children, empty }) {
  if (loading) return <p className="a-loading mono">Loading…</p>;
  if (error) return <p className="a-error">{error}</p>;
  if (empty) return <p className="a-empty">{empty}</p>;
  return children;
}
