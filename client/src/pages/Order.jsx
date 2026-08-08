import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { npr, MODES } from '../lib/format';
import { Receipt } from '../components';

const INDIA = [
  ['PLACED', 'Order placed', 'We have your order and will call to confirm.'],
  ['PROCURING', 'Buying in India', 'Purchase order sent to our supplier.'],
  ['SUPPLIER_SHIPPED', 'Supplier dispatched', 'On its way to our Delhi hub.'],
  ['AT_HUB', 'At our India hub', 'Received, checked and weighed.'],
];
const NEPAL = [
  ['EXPORT_READY', 'Packed for export', 'Documents prepared for customs.'],
  ['IN_TRANSIT', 'Crossing the border', 'On the road or in the air.'],
  ['CUSTOMS', 'At Nepal customs', 'Clearing formalities.'],
  ['OUT_FOR_DELIVERY', 'Out for delivery', 'A rider is bringing it to you.'],
  ['DELIVERED', 'Delivered', 'Received and paid.'],
];

export function Order() {
  const { orderNo } = useParams();
  const [order, setOrder] = useState(null);

  useEffect(() => {
    api.order(orderNo).then(setOrder).catch(() => setOrder(false));
  }, [orderNo]);

  if (order === false) {
    return (
      <main className="wrap empty">
        <h1 style={{ fontSize: 'var(--t-2xl)' }}>No order with that number</h1>
        <p className="muted">Check the number from your confirmation message.</p>
        <Link to="/track" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>Try again</Link>
      </main>
    );
  }
  if (!order) return <main className="wrap"><p className="dim mono" style={{ padding: 'var(--s8) 0' }}>Loading…</p></main>;

  const idxIndia = INDIA.findIndex(([k]) => k === order.statusIndia);
  const idxNepal = NEPAL.findIndex(([k]) => k === order.statusNepal);
  const mode = MODES.find((m) => m.id === order.logisticsMode);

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
      <div className="crumbs"><Link to="/">Home</Link> / Order</div>

      <div className="card" style={{ marginBottom: 'var(--s6)' }}>
        <span className="eyebrow">Order confirmed</span>
        <h1 className="mono" style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s2) 0', letterSpacing: '-.01em' }}>
          {order.orderNo}
        </h1>
        <p className="muted" style={{ margin: 0, maxWidth: '52ch' }}>
          We will call {order.address.phone} to confirm before buying the part in India.
          Keep {npr(order.codDueNpr)} ready for the rider.
        </p>
      </div>

      <div className="ord-grid">
        <div className="legs">
          <Leg title="In India" steps={INDIA} active={idxIndia} />
          <div className="border-mark">Border crossing · {mode?.name}</div>
          <Leg title="In Nepal" steps={NEPAL} active={idxNepal < 0 ? -1 : idxNepal} />
        </div>

        <aside className="stack" style={{ gap: 'var(--s4)' }}>
          <div className="card">
            <span className="eyebrow">What you ordered</span>
            <div className="stack" style={{ marginTop: 'var(--s3)', gap: 'var(--s2)' }}>
              {order.items.map((i) => (
                <div key={i.slug} className="between" style={{ fontSize: 'var(--t-sm)' }}>
                  <span>{i.name} <span className="dim mono" style={{ fontSize: 'var(--t-xs)' }}>×{i.qty}</span></span>
                  <span className="mono">{npr(i.unitLandedNpr * i.qty)}</span>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 'var(--s4)' }}><Receipt quote={order.quote} note={false} /></div>
          </div>

          <div className="card">
            <span className="eyebrow">Delivering to</span>
            <p style={{ fontSize: 'var(--t-sm)', marginBottom: 0, lineHeight: 1.7 }}>
              {order.address.fullName}<br />
              {order.address.tole}<br />
              {order.address.municipality} ward {order.address.ward}<br />
              {order.address.district}, {order.address.province}<br />
              <span className="mono dim">{order.address.phone}</span>
            </p>
          </div>
        </aside>
      </div>

      <style>{`
        .ord-grid { display:grid; grid-template-columns: minmax(0,1fr) minmax(0,380px); gap: var(--s7); align-items:start; margin-bottom: var(--s8); }
        @media (max-width: 900px) { .ord-grid { grid-template-columns: 1fr; gap: var(--s5); } }
      `}</style>
    </main>
  );
}

export function Track() {
  const [no, setNo] = useState('');
  const nav = useNavigate();
  return (
    <main className="wrap" style={{ maxWidth: 560, paddingBlock: 'var(--s8)' }}>
      <span className="eyebrow">Track an order</span>
      <h1 style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s3) 0' }}>Where is my part?</h1>
      <p className="muted">Enter the order number from your confirmation message.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (no.trim()) nav('/order/' + no.trim().toUpperCase()); }}
            className="stack" style={{ marginTop: 'var(--s4)' }}>
        <div className="field">
          <label htmlFor="ono">Order number</label>
          <input id="ono" value={no} onChange={(e) => setNo(e.target.value)} placeholder="VJ8K2P41" />
        </div>
        <button className="btn btn-primary btn-lg">Track it</button>
      </form>
    </main>
  );
}
