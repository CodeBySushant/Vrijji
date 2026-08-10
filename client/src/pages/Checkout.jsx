import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { npr } from '../lib/format';

/**
 * A cart line's share of the order total, taken from the server quote so the
 * lines always sum to exactly what the customer pays. Falls back to the
 * indicative unit price only while the quote is still loading.
 */
/** Plain-language reason a mode is unavailable. */
function blockReason(t, block) {
  if (!block) return '';
  if (block.code === 'TOO_HEAVY') {
    return t('co.blockHeavy')
      .replace('{part}', block.part)
      .replace('{limit}', block.limitKg);
  }
  return t('co.blockRestricted').replace('{part}', block.part);
}

function lineTotal(quote, item) {
  const hit = quote?.lines?.find((l) => l.slug === item.slug);
  return hit ? hit.lineNpr : item.priceNpr * item.qty;
}
import { useI18n } from '../lib/i18n';
import { useCart } from '../lib/cart';
import { Receipt, PartGlyph } from '../components';

/* ================= Cart ================= */
export function Cart() {
  const cart = useCart();
  const { t, tPart } = useI18n();
  const [quote, setQuote] = useState(null);

  useEffect(() => {
    if (!cart.items.length) return setQuote(null);
    api.quote(cart.items.map((i) => ({ slug: i.slug, qty: i.qty })), 'ROAD')
      .then(setQuote).catch(() => {});
  }, [cart.items]);

  if (!cart.items.length) {
    return (
      <main className="wrap empty">
        <h1 style={{ fontSize: 'var(--t-2xl)' }}>{t('cart.emptyTitle')}</h1>
        <p className="muted">{t('cart.emptyBody')}</p>
        <Link to="/parts" className="btn btn-primary btn-lg" style={{ marginTop: 'var(--s4)' }}>
          {t('cart.browse')}
        </Link>
      </main>
    );
  }

  return (
    <main className="wrap">
      <div className="crumbs"><Link to="/">{t('common.home')}</Link> / {t('common.cart')}</div>
      <h1 style={{ fontSize: 'var(--t-2xl)', marginBottom: 'var(--s5)' }}>{t('cart.title')}</h1>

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
                  <Link to={'/p/' + i.slug} className="part-name" style={{ display: 'block' }}>{tPart(i.name)}</Link>
                  <button onClick={() => cart.remove(i.slug)} className="linkish">{t('common.remove')}</button>
                </div>
              </div>
              <div className="row">
                <div className="field" style={{ width: 84 }}>
                  <select value={i.qty} onChange={(e) => cart.setQty(i.slug, Number(e.target.value))}
                          aria-label={t('common.qty')}>
                    {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </div>
                <div className="mono" style={{ minWidth: 100, textAlign: 'right' }}>
                  {/* The engine's allocated share, not unitPrice x qty. Charges
                      billed once per shipment (the freight minimum especially)
                      were otherwise counted once per line, so the lines could
                      overstate the order by hundreds of rupees. */}
                  {npr(lineTotal(quote, i))}
                </div>
              </div>
            </div>
          ))}
        </div>

        <aside className="card ck-side">
          <span className="eyebrow">{t('cart.total')}</span>
          <div style={{ marginTop: 'var(--s3)' }}><Receipt quote={quote} /></div>
          <Link to="/checkout" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 'var(--s4)' }}>
            {t('cart.continue')}
          </Link>
        </aside>
      </div>
    </main>
  );
}

/* ================= Checkout ================= */
export function Checkout() {
  const cart = useCart();
  const nav = useNavigate();
  const { t, modes } = useI18n();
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
        <h1 style={{ fontSize: 'var(--t-2xl)' }}>{t('co.emptyTitle')}</h1>
        <Link to="/parts" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>{t('co.browse')}</Link>
      </main>
    );
  }

  const place = async () => {
    setErr(''); setBusy(true);
    try {
      const order = await api.placeOrder({
        items: cart.items.map((i) => ({ slug: i.slug, qty: i.qty })),
        mode,
        address: { ...a, ward: Number(a.ward) || 0 },
      });
      cart.clear();
      nav('/order/' + order.orderNo);
    } catch (e) {
      setErr(e.message === 'Address incomplete' ? t('co.incomplete') : e.message);
      setBusy(false);
    }
  };

  return (
    <main className="wrap">
      <div className="crumbs"><Link to="/cart">{t('common.cart')}</Link> / {t('co.crumb')}</div>
      <h1 style={{ fontSize: 'var(--t-2xl)', marginBottom: 'var(--s5)' }}>{t('co.title')}</h1>

      <div className="ck-grid">
        <div className="stack" style={{ gap: 'var(--s6)' }}>
          <section>
            <span className="eyebrow">{t('co.addr')}</span>
            <div className="stack" style={{ marginTop: 'var(--s3)' }}>
              <div className="field-row">
                <div className="field">
                  <label htmlFor="fn">{t('co.name')}</label>
                  <input id="fn" value={a.fullName} onChange={set('fullName')} placeholder="Ram Bahadur Thapa" />
                </div>
                <div className="field">
                  <label htmlFor="ph">{t('co.phone')}</label>
                  <input id="ph" value={a.phone} onChange={set('phone')} placeholder="98XXXXXXXX" inputMode="numeric" />
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="pr">{t('co.province')}</label>
                  <select id="pr" value={a.province} onChange={set('province')}>
                    <option value="">{t('co.chooseProvince')}</option>
                    {provinces.map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="di">{t('co.district')}</label>
                  <select id="di" value={a.district} onChange={set('district')} disabled={!a.province}>
                    <option value="">{t('co.chooseDistrict')}</option>
                    {districts.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              <div className="field-row">
                <div className="field">
                  <label htmlFor="mu">{t('co.muni')}</label>
                  <select id="mu" value={a.municipality} onChange={set('municipality')} disabled={!a.district}>
                    <option value="">{t('co.chooseMuni')}</option>
                    {munis.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="wd">{t('co.ward')}</label>
                  <input id="wd" value={a.ward} onChange={set('ward')} placeholder="12" inputMode="numeric" />
                </div>
              </div>

              <div className="field">
                <label htmlFor="to">{t('co.tole')}</label>
                <input id="to" value={a.tole} onChange={set('tole')} placeholder="Gairidhara, Himalayan Java" />
              </div>

              <div className="field">
                <label htmlFor="alt">{t('co.alt')}</label>
                <input id="alt" value={a.altPhone} onChange={set('altPhone')} placeholder={t('co.altPh')} />
              </div>
            </div>
          </section>

          <section>
            <span className="eyebrow">{t('co.speed')}</span>
            <div className="stack" style={{ marginTop: 'var(--s3)' }}>
              {modes.map((m) => {
                // Air will not take a battery and a courier will not take a
                // 34kg bumper. Disable those with the reason showing, rather
                // than letting the order be refused later at the hub.
                const rule = quote?.carriage?.find((c) => c.mode === m.id);
                const blocked = rule ? !rule.allowed : false;
                return (
                <button key={m.id} type="button" disabled={blocked}
                        className={'opt' + (mode === m.id ? ' on' : '') + (blocked ? ' opt-blocked' : '')}
                        onClick={() => !blocked && setMode(m.id)} aria-pressed={mode === m.id}>
                  <span className="opt-radio" />
                  <span style={{ flex: 1, textAlign: 'left' }}>
                    <span style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: 'var(--t-sm)' }}>{m.name}</span>
                    <span className="dim" style={{ display: 'block', fontSize: 'var(--t-xs)' }}>
                      {blocked ? blockReason(t, rule.block) : m.note}
                    </span>
                  </span>
                  <span className="mono" style={{ fontSize: 'var(--t-xs)' }}>{m.time}</span>
                </button>
                );
              })}
            </div>
            <p className="dim" style={{ fontSize: 'var(--t-xs)', marginTop: 'var(--s3)' }}>{t('co.freightNote')}</p>
          </section>

          <section>
            <span className="eyebrow">{t('co.payment')}</span>
            <div className="opt on" style={{ marginTop: 'var(--s3)', cursor: 'default' }}>
              <span className="opt-radio" />
              <span style={{ flex: 1 }}>
                <span style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: 'var(--t-sm)' }}>{t('co.cod')}</span>
                <span className="dim" style={{ display: 'block', fontSize: 'var(--t-xs)' }}>{t('co.codNote')}</span>
              </span>
            </div>
          </section>
        </div>

        <aside className="card ck-side">
          <span className="eyebrow">{t('cart.total')}</span>
          <div style={{ marginTop: 'var(--s3)' }}><Receipt quote={quote} /></div>

          {err && <p style={{ color: 'var(--red)', fontSize: 'var(--t-sm)', marginTop: 'var(--s3)' }}>{err}</p>}

          <button className="btn btn-primary btn-block btn-lg" style={{ marginTop: 'var(--s4)' }}
                  onClick={place} disabled={busy}>
            {busy ? t('co.placing') : t('co.place')}
          </button>
          <p className="dim" style={{ fontSize: 'var(--t-xs)', marginTop: 'var(--s3)', lineHeight: 1.5 }}>
            {t('co.callNote1')} {a.phone || t('co.yourNumber')} {t('co.callNote2')}
          </p>
        </aside>
      </div>
    </main>
  );
}
