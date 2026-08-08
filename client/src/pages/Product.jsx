import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { npr } from '../lib/format';
import { useI18n } from '../lib/i18n';
import { useCart } from '../lib/cart';
import { PartGlyph, PartCard, Receipt, useStock } from '../components';
import { readVehicle } from '../components/VehicleSelector';

export default function Product() {
  const { slug } = useParams();
  const nav = useNavigate();
  const cart = useCart();
  const { t, tCat, tPart, modes } = useI18n();
  const stock = useStock();
  const [part, setPart] = useState(null);
  const [quote, setQuote] = useState(null);
  const [qty, setQty] = useState(1);
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const vehicle = readVehicle();

  useEffect(() => { setPart(null); api.part(slug).then(setPart).catch(() => setPart(false)); }, [slug]);

  useEffect(() => {
    if (!part) return;
    api.quote([{ slug: part.slug, qty }], 'ROAD').then(setQuote).catch(() => {});
  }, [part, qty]);

  if (part === false) {
    return (
      <main className="wrap empty">
        <h1>{t('pdp.notFoundTitle')}</h1>
        <p className="muted">{t('pdp.notFoundBody')}</p>
        <Link to="/parts" className="btn btn-primary">{t('pdp.backToCat')}</Link>
      </main>
    );
  }
  if (!part) return <main className="wrap"><p className="dim mono" style={{ padding: 'var(--s8) 0' }}>{t('common.loading')}</p></main>;

  const s = stock(part.stock);
  const soldOut = part.stock <= 0;

  const add = () => {
    cart.add(part, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  };

  const spec = [
    [t('pdp.brand'), part.brand],
    [t('pdp.category'), tCat(part.category)],
    [t('pdp.weight'), part.weightKg ? part.weightKg + ' kg' : t('pdp.confirming')],
    [t('pdp.avail'), part.etaDays + ' ' + t('pdp.availVal')],
    [t('pdp.partNo'), t('pdp.partNoVal')],
  ];

  return (
    <main className="wrap">
      <div className="crumbs">
        <Link to="/">{t('common.home')}</Link> / <Link to={'/parts?category=' + part.category}>{tCat(part.category)}</Link> / {tPart(part.name)}
      </div>

      <div className="pdp-grid">
        <div>
          <div className="part-fig" style={{ borderRadius: 'var(--r-lg)', border: '1px solid var(--line)', aspectRatio: '16/10' }}>
            <PartGlyph category={part.category} size={180} />
          </div>

          <div style={{ marginTop: 'var(--s6)' }}>
            <span className="eyebrow">{t('pdp.spec')}</span>
            <table className="mono" style={{ width: '100%', borderCollapse: 'collapse', marginTop: 'var(--s3)', fontSize: 'var(--t-sm)' }}>
              <tbody>
                {spec.map(([k, v]) => (
                  <tr key={k}>
                    <td style={{ padding: '11px 0', borderBottom: '1px solid var(--line)', color: 'var(--ink-3)', width: '45%' }}>{k}</td>
                    <td style={{ padding: '11px 0', borderBottom: '1px solid var(--line)' }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {part.alternatives?.length > 0 && (
            <div style={{ marginTop: 'var(--s6)' }}>
              <span className="eyebrow">{t('pdp.alts')}</span>
              <div className="parts-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 'var(--s3)' }}>
                {part.alternatives.slice(0, 3).map((a) => <PartCard key={a.slug} part={a} />)}
              </div>
            </div>
          )}
        </div>

        <aside>
          <span className="part-brand">{part.brand}</span>
          <h1 style={{ fontSize: 'var(--t-xl)', margin: 'var(--s2) 0 var(--s3)' }}>{tPart(part.name)}</h1>

          {vehicle?.brand && (
            <div className="pill" style={{ display: 'inline-block', marginBottom: 'var(--s3)' }}>
              {t('pdp.fitsYour')} {vehicle.brand} {vehicle.model} {vehicle.year}
            </div>
          )}

          <div className={'stock ' + s.cls} style={{ marginBottom: 'var(--s4)' }}>{s.text}</div>

          <div style={{ fontFamily: 'var(--mono)', fontSize: '2rem', fontWeight: 500, letterSpacing: '-.02em' }}>
            {npr(quote ? quote.total : part.priceNpr * qty)}
          </div>
          <button onClick={() => setOpen((o) => !o)} className="mono breakdown-toggle" aria-expanded={open}>
            {open ? t('pdp.hideBreakdown') : t('pdp.showBreakdown')}
          </button>

          {open && <div style={{ marginTop: 'var(--s3)' }}><Receipt quote={quote} /></div>}

          <div className="row" style={{ marginTop: 'var(--s5)', alignItems: 'flex-end' }}>
            <div className="field" style={{ width: 104 }}>
              <label htmlFor="qty">{t('common.qty')}</label>
              <select id="qty" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-lg" style={{ flex: 1 }} disabled={soldOut} onClick={add}>
              {soldOut ? t('stock.out') : added ? t('pdp.added') : t('pdp.add')}
            </button>
          </div>

          <button className="btn btn-dark btn-block btn-lg" style={{ marginTop: 'var(--s2)' }}
                  disabled={soldOut} onClick={() => { cart.add(part, qty); nav('/checkout'); }}>
            {t('pdp.buy')}
          </button>

          <div className="card" style={{ marginTop: 'var(--s5)', padding: 'var(--s4)' }}>
            <span className="eyebrow">{t('pdp.chooseAt')}</span>
            <div className="stack" style={{ marginTop: 'var(--s3)', gap: 'var(--s2)' }}>
              {modes.map((m) => (
                <div key={m.id} className="between" style={{ fontSize: 'var(--t-sm)' }}>
                  <span>{m.name}</span>
                  <span className="mono dim" style={{ fontSize: 'var(--t-xs)' }}>{m.time}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {part.related?.length > 0 && (
        <section style={{ margin: 'var(--s8) 0' }}>
          <span className="eyebrow">{t('pdp.related')}</span>
          <div className="parts-grid" style={{ marginTop: 'var(--s3)' }}>
            {part.related.map((r) => <PartCard key={r.slug} part={r} />)}
          </div>
        </section>
      )}
    </main>
  );
}
