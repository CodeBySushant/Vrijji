import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { npr } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { Receipt } from '../components';

const INDIA_KEYS = ['PLACED', 'PROCURING', 'SUPPLIER_SHIPPED', 'AT_HUB'];
const NEPAL_KEYS = ['EXPORT_READY', 'IN_TRANSIT', 'CUSTOMS', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export function Order() {
  const { orderNo } = useParams();
  const { t, tPart, modes } = useI18n();
  const [order, setOrder] = useState(null);

  useEffect(() => { api.order(orderNo).then(setOrder).catch(() => setOrder(false)); }, [orderNo]);

  if (order === false) {
    return (
      <main className="wrap empty">
        <h1 style={{ fontSize: 'var(--t-2xl)' }}>{t('ord.notFoundTitle')}</h1>
        <p className="muted">{t('ord.notFoundBody')}</p>
        <Link to="/track" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>{t('ord.tryAgain')}</Link>
      </main>
    );
  }
  if (!order) return <main className="wrap"><p className="dim mono" style={{ padding: 'var(--s8) 0' }}>{t('common.loading')}</p></main>;

  const india = INDIA_KEYS.map((k, i) => [k, t('ord.s' + (i + 1)), t('ord.s' + (i + 1) + 'b')]);
  const nepal = NEPAL_KEYS.map((k, i) => [k, t('ord.s' + (i + 5)), t('ord.s' + (i + 5) + 'b')]);

  const idxIndia = INDIA_KEYS.indexOf(order.statusIndia);
  const idxNepal = NEPAL_KEYS.indexOf(order.statusNepal);
  const mode = modes.find((m) => m.id === order.logisticsMode);

  const Leg = ({ title, steps, active }) => (
    <div>
      <div className="leg-head">{title}</div>
      <div className="steps">
        {steps.map(([key, name, note], i) => {
          const done = active > i;
          const now = active === i;
          return (
            <div key={key} className={'step' + (done ? ' done' : '') + (now ? ' now' : '')}>
              <span className="dot">{done ? '✓' : i + 1}</span>
              <div>
                <div className="step-name">{name}</div>
                <div className="step-note">{note}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <main className="wrap">
      <div className="crumbs"><Link to="/">{t('common.home')}</Link> / {t('ord.crumb')}</div>

      <div className="card" style={{ marginBottom: 'var(--s6)' }}>
        <span className="eyebrow">{t('ord.confirmed')}</span>
        <h1 className="mono" style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s2) 0', letterSpacing: '-.01em' }}>
          {order.orderNo}
        </h1>
        <p className="muted" style={{ margin: 0, maxWidth: '56ch' }}>
          {t('ord.callNote1')} {order.address.phone} {t('ord.callNote2')} {npr(order.codDueNpr)} {t('ord.callNote3')}
        </p>
      </div>

      <div className="ord-grid">
        <div className="legs">
          <Leg title={t('ord.inIndia')} steps={india} active={idxIndia} />
          <div className="border-mark">{t('ord.border')} · {mode?.name}</div>
          <Leg title={t('ord.inNepal')} steps={nepal} active={idxNepal} />
        </div>

        <aside className="stack" style={{ gap: 'var(--s4)' }}>
          <div className="card">
            <span className="eyebrow">{t('ord.whatOrdered')}</span>
            <div className="stack" style={{ marginTop: 'var(--s3)', gap: 'var(--s2)' }}>
              {order.items.map((i) => (
                <div key={i.slug} className="between" style={{ fontSize: 'var(--t-sm)' }}>
                  <span>{tPart(i.name)} <span className="dim mono" style={{ fontSize: 'var(--t-xs)' }}>×{i.qty}</span></span>
                  <span className="mono">{npr(i.unitLandedNpr * i.qty)}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 'var(--s4)' }}><Receipt quote={order.quote} note={false} /></div>
          </div>

          <div className="card">
            <span className="eyebrow">{t('ord.deliverTo')}</span>
            <p style={{ fontSize: 'var(--t-sm)', marginBottom: 0, lineHeight: 1.7 }}>
              {order.address.fullName}<br />
              {order.address.tole}<br />
              {order.address.municipality} — {order.address.ward}<br />
              {order.address.district}, {order.address.province}<br />
              <span className="mono dim">{order.address.phone}</span>
            </p>
          </div>
        </aside>
      </div>
    </main>
  );
}

export function Track() {
  const { t } = useI18n();
  const [no, setNo] = useState('');
  const nav = useNavigate();
  return (
    <main className="wrap" style={{ maxWidth: 560, paddingBlock: 'var(--s8)' }}>
      <span className="eyebrow">{t('trk.eyebrow')}</span>
      <h1 style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s3) 0' }}>{t('trk.title')}</h1>
      <p className="muted">{t('trk.lede')}</p>
      <form onSubmit={(e) => { e.preventDefault(); if (no.trim()) nav('/order/' + no.trim().toUpperCase()); }}
            className="stack" style={{ marginTop: 'var(--s4)' }}>
        <div className="field">
          <label htmlFor="ono">{t('trk.label')}</label>
          <input id="ono" value={no} onChange={(e) => setNo(e.target.value)} placeholder="VJ8K2P41" />
        </div>
        <button className="btn btn-primary btn-lg">{t('trk.btn')}</button>
      </form>
    </main>
  );
}
