import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { npr, MODES } from '../lib/format';
import { useCart } from '../lib/cart';
import { Receipt, PartGlyph } from '../components';

/* ================= Cart ================= */
export function Cart() {
  const cart = useCart();
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    if (!cart.items.length) return setQuote(null);
    api.quote(cart.items.map((i) => ({ slug: i.slug, qty: i.qty })), 'ROAD')
      .then(setQuote).catch(() => {});
  }, [cart.items]);

  if (!cart.items.length) {
    return (
      <main className="wrap empty">
        <h1 style={{ fontSize: 'var(--t-2xl)' }}>Your cart is empty</h1>
        <p className="muted">Start with the part that brought you here.</p>
        <Link to="/parts" className="btn btn-primary btn-lg" style={{ marginTop: 'var(--s4)' }}>
          Browse the catalogue
        </Link>
      </main>
    );
  }

  return (
    <main className="wrap">
      <div className="crumbs"><Link to="/">Home</Link> / Cart</div>
      <h1 style={{ fontSize: 'var(--t-2xl)', marginBottom: 'var(--s5)' }}>Your cart</h1>

      <div className="ck-grid">
        <div>
          {cart.items.map((i) => (
            <div key={i.slug} className="between"
                 style={{ padding: 'var(--s3) 0', borderBottom: '1px solid var(--line)', alignItems: 'flex-start' }}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div style={{ background: 'var(--paper-2)', border: '1px solid var(--line)', borderRadius: 'var(--r-md)', padding: 'var(--s2)', flex: 'none' }}>
                  <PartGlyph category={i.category} size={52} />
                </div>
                <div>
                  <div className="part-brand">{i.brand}</div>
                  <Link to={'/p/' + i.slug} className="part-name" style={{ display: 'block' }}>{i.name}</Link>
                  <button onClick={() => cart.remove(i.slug)}
                          style={{ background: 'none', border: 0, padding: '6px 0', color: 'var(--ink-3)', cursor: 'pointer', fontSize: 'var(--t-xs)', fontFamily: 'var(--mono)' }}>
                    remove
                  </button>
                </div>
              </div>
              <div className="row">
                <div className="field" style={{ width: 84 }}>
                  <select value={i.qty} onChange={(e) => cart.setQty(i.slug, Number(e.target.value))}
                          aria-label={'Quantity for ' + i.name}>
                    {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div className="mono" style={{ minWidth: 100, textAlign: 'right' }}>
                  {npr(i.priceNpr * i.qty)}
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="card" style={{ position: 'sticky', top: 92 }}>
          <span className="eyebrow">Order total</span>
          <div style={{ marginTop: 'var(--s3)' }}><Receipt quote={quote} /></div>
          <Link to="/checkout" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 'var(--s4)' }}>
            Continue to delivery
          </Link>
        </aside>
      </div>
      <CkStyles />
    </main>
  );
}

/* ================= Checkout ================= */
export function Checkout() {
  const cart = useCart();
  const nav = useNavigate();
  const [mode, setMode] = useState('ROAD');
  const [quote, setQuote] = useState(null);
  const [provinces, setProvinces] = useState([]);
  const [districts, setDistricts] = useState([]);
  const [munis, setMunis] = useState([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [a, setA] = useState({
    fullName: '', phone: '', altPhone: '',
    province: '', district: '', municipality: '', ward: '', tole: '', instructions: '',
  });

  useEffect(() => { api.provinces().then(setProvinces).catch(() => {}); }, []);
  useEffect(() => {
    if (!a.province) return setDistricts([]);
    api.districts(a.province).then(setDistricts).catch(() => {});
  }, [a.province]);
  useEffect(() => {
    if (!a.province || !a.district) return setMunis([]);
    api.municipalities(a.province, a.district).then(setMunis).catch(() => {});
  }, [a.province, a.district]);

  useEffect(() => {
    if (!cart.items.length) return;
    api.quote(cart.items.map((i) => ({ slug: i.slug, qty: i.qty })), mode)
      .then(setQuote).catch(() => {});
  }, [cart.items, mode]);

  const set = (k) => (e) => {
    const val = e.target.value;
    setA((p) => {
      const n = { ...p, [k]: val };
      if (k === 'province') { n.district = ''; n.municipality = ''; }
      if (k === 'district') { n.municipality = ''; }
      return n;
    });
  };

  if (!cart.items.length) {
    return (
      <main className="wrap empty">
        <h1 style={{ fontSize: 'var(--t-2xl)' }}>There is nothing to check out</h1>
        <Link to="/parts" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>Browse parts</Link>
      </main>
    );
  }

  const place = async () => {
    setErr('');
    setBusy(true);
    try {
      const order = await api.placeOrder({
        items: cart.items.map((i) => ({ slug: i.slug, qty: i.qty })),
        mode,
        address: { ...a, ward: Number(a.ward) || 0 },
      });
      cart.clear();
      nav('/order/' + order.orderNo);
    } catch (e) {
      setErr(e.message === 'Address incomplete'
        ? 'Fill in every delivery field so the rider can find you.'
        : e.message);
      setBusy(false);
    }
  };

  return (
    <main className="wrap">
      <div className="crumbs"><Link to="/cart">Cart</Link> / Delivery</div>
      <h1 style={{ fontSize: 'var(--t-2xl)', marginBottom: 'var(--s5)' }}>Where is it going?</h1>

      <div className="ck-grid">
        <div className="stack" style={{ gap: 'var(--s6)' }}>
          {/* Address */}
          <section>
            <span className="eyebrow">Delivery address</span>
            <div className="stack" style={{ marginTop: 'var(--s3)' }}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="fn">Full name</label>
                  <input id="fn" value={a.fullName} onChange={set('fullName')} placeholder="Ram Bahadur Thapa" />
                </div>
                <div className="field">
                  <label htmlFor="ph">Mobile number</label>
                  <input id="ph" value={a.phone} onChange={set('phone')} placeholder="98XXXXXXXX" inputMode="numeric" />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="pr">Province</label>
                  <select id="pr" value={a.province} onChange={set('province')}>
                    <option value="">Choose province</option>
                    {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="di">District</label>
                  <select id="di" value={a.district} onChange={set('district')} disabled={!a.province}>
                    <option value="">Choose district</option>
                    {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="mu">Municipality</label>
                  <select id="mu" value={a.municipality} onChange={set('municipality')} disabled={!a.district}>
                    <option value="">Choose municipality</option>
                    {munis.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="wd">Ward number</label>
                  <input id="wd" value={a.ward} onChange={set('ward')} placeholder="12" inputMode="numeric" />
                </div>
              </div>

              <div className="field">
                <label htmlFor="to">Tole and nearest landmark</label>
                <input id="to" value={a.tole} onChange={set('tole')}
                       placeholder="Gairidhara, behind Himalayan Java" />
              </div>

              <div className="field">
                <label htmlFor="alt">Second number (optional)</label>
                <input id="alt" value={a.altPhone} onChange={set('altPhone')} placeholder="Someone who can receive it" />
              </div>
            </div>
          </section>

          {/* Logistics mode — the headline feature */}
          <section>
            <span className="eyebrow">How fast should it travel?</span>
            <div className="stack" style={{ marginTop: 'var(--s3)' }}>
              {MODES.map((m) => (
                <button key={m.id} type="button"
                        className={'opt' + (mode === m.id ? ' on' : '')}
                        onClick={() => setMode(m.id)}
                        aria-pressed={mode === m.id}>
                  <span className="opt-radio" />
                  <span style={{ flex: 1, textAlign: 'left' }}>
                    <span style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: 'var(--t-sm)' }}>{m.name}</span>
                    <span className="dim" style={{ display: 'block', fontSize: 'var(--t-xs)' }}>{m.note}</span>
                  </span>
                  <span className="mono" style={{ fontSize: 'var(--t-xs)' }}>{m.time}</span>
                </button>
              ))}
            </div>
            <p className="dim" style={{ fontSize: 'var(--t-xs)', marginTop: 'var(--s3)' }}>
              Shipping is not charged on this order. Once our freight rates are live,
              each option will show its own price here before you confirm.
            </p>
          </section>

          {/* Payment */}
          <section>
            <span className="eyebrow">Payment</span>
            <div className="opt on" style={{ marginTop: 'var(--s3)', cursor: 'default' }}>
              <span className="opt-radio" />
              <span style={{ flex: 1 }}>
                <span style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: 'var(--t-sm)' }}>Cash on delivery</span>
                <span className="dim" style={{ display: 'block', fontSize: 'var(--t-xs)' }}>
                  Pay the full amount when the part reaches you.
                </span>
              </span>
            </div>
          </section>
        </div>

        <aside className="card" style={{ position: 'sticky', top: 92 }}>
          <span className="eyebrow">Order total</span>
          <div style={{ marginTop: 'var(--s3)' }}><Receipt quote={quote} /></div>

          {err && (
            <p style={{ color: 'var(--red)', fontSize: 'var(--t-sm)', marginTop: 'var(--s3)' }}>{err}</p>
          )}

          <button className="btn btn-primary btn-block btn-lg" style={{ marginTop: 'var(--s4)' }}
                  onClick={place} disabled={busy}>
            {busy ? 'Placing your order…' : 'Place order'}
          </button>
          <p className="dim" style={{ fontSize: 'var(--t-xs)', marginTop: 'var(--s3)', lineHeight: 1.5 }}>
            We will call you on {a.phone || 'your number'} to confirm before we buy the part in India.
          </p>
        </aside>
      </div>
      <CkStyles />
    </main>
  );
}

function CkStyles() {
  return (
    <style>{`
      .ck-grid {
        display: grid;
        grid-template-columns: minmax(0,1fr) minmax(0,380px);
        gap: var(--s7);
        align-items: start;
        margin-bottom: var(--s8);
      }
      @media (max-width: 900px) {
        .ck-grid { grid-template-columns: 1fr; gap: var(--s5); }
        .ck-grid aside { position: static !important; }
      }
    `}</style>
  );
}
