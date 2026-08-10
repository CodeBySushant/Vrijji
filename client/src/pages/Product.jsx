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
  // `null` means the supplier published no stock figure, not zero — and
  // `null <= 0` is true in JavaScript, which disabled Add to cart on every
  // boodmo part. Only a real number at or below zero is sold out.
  //
  // Unknown availability is orderable by design: Vrijji buys to order, and the
  // two-leg model already handles a supplier stockout through
  // PARTIALLY_PROCURED (§8) rather than by refusing the sale up front.
  const soldOut = typeof part.stock === 'number' && part.stock <= 0;

  // A part the supplier publishes no price for cannot be quoted, so checkout
  // would refuse it with a 409 after the customer had already filled in an
  // address. Better to say so here and offer the WhatsApp route instead.
  const unpriced = part.priceNpr == null;
  const cannotBuy = soldOut || unpriced;

  const add = () => {
    cart.add(part, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  };

  // Every row is filtered on a real value. Without that this table printed
  // "null days" and an estimated weight presented as fact.
  const spec = [
    [t('pdp.brand'), part.brand],
    [t('pdp.category'), part.categoryName || tCat(part.category)],
    [
      t('pdp.weight'),
      part.weightKg
        ? part.weightKg + ' kg' + (part.weightIsEstimated ? ' ' + t('pdp.estimated') : '')
        : t('pdp.confirming'),
    ],
    // Delivery estimate comes from a seller offer; without one there is nothing
    // honest to print.
    part.etaDays != null ? [t('pdp.avail'), part.etaDays + ' ' + t('pdp.availVal')] : null,
    // The supplier publishes a public part number only sometimes, and §17.3 is
    // still unresolved, so show it when it exists and say nothing when it does not.
    part.partNumber ? [t('pdp.partNo'), part.partNumber] : null,
  ].filter(Boolean);

  return (
    <main className="wrap">
      <div className="crumbs">
        <Link to="/">{t('common.home')}</Link> / <Link to={'/parts?category=' + part.category}>
          {/* The supplier gives us the category name on the part itself, so use
              it. Translating the raw id printed "4037" — the same fault as the
              old cat.NNNN labels, in a spot I missed. */}
          {part.categoryName || tCat(part.category)}
        </Link> / {tPart(part.name)}
      </div>

      <div className="pdp-grid">
        <div>
          <div className="part-fig" style={{ borderRadius: 'var(--r-lg)', border: '1px solid var(--line)', aspectRatio: '16/10' }}>
            <PartGlyph category={part.category} name={part.className || part.name} size={180} />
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

          {vehicle?.brand && <FitmentBand part={part} vehicle={vehicle} t={t} />}

          <div className={'stock ' + s.cls} style={{ marginBottom: 'var(--s4)' }}>{s.text}</div>

          <div style={{ fontFamily: 'var(--mono)', fontSize: '2rem', fontWeight: 500, letterSpacing: '-.02em' }}>
            {unpriced
              ? <span style={{ fontSize: 'var(--t-md)', fontFamily: 'var(--body)', color: 'var(--ink-3)' }}>
                  {t('part.priceOnRequest')}
                </span>
              : npr(quote ? quote.total : part.priceNpr * qty)}
          </div>
          <button onClick={() => setOpen((o) => !o)} className="mono breakdown-toggle" aria-expanded={open}>
            {open ? t('pdp.hideBreakdown') : t('pdp.showBreakdown')}
          </button>

          {open && !unpriced && <div style={{ marginTop: 'var(--s3)' }}><Receipt quote={quote} /></div>}

          {unpriced && (
            <a className="btn btn-ghost btn-block" style={{ marginTop: 'var(--s3)' }}
               href={'https://wa.me/9779800000000?text=' + encodeURIComponent(
                 `Price request: ${part.name}${part.partNumber ? ' (' + part.partNumber + ')' : ''}`)}
               target="_blank" rel="noreferrer noopener">
              {t('pdp.askPriceCta')}
            </a>
          )}

          <div className="row" style={{ marginTop: 'var(--s5)', alignItems: 'flex-end' }}>
            <div className="field" style={{ width: 104 }}>
              <label htmlFor="qty">{t('common.qty')}</label>
              <select id="qty" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-lg" style={{ flex: 1 }}
                    disabled={cannotBuy} onClick={add}>
              {soldOut ? t('stock.out')
                : unpriced ? t('pdp.askPrice')
                : added ? t('pdp.added') : t('pdp.add')}
            </button>
          </div>

          <button className="btn btn-dark btn-block btn-lg" style={{ marginTop: 'var(--s2)' }}
                  disabled={cannotBuy} onClick={() => { cart.add(part, qty); nav('/checkout'); }}>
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

/* ---------- Fitment ----------
   This band used to assert "Fits your 2018 Swift" for every part, because the
   mock catalogue marked everything fitsAll. It was a promise the system could
   not keep, and wrong-part orders are the single largest source of loss in a
   cross-border model where returns are uneconomic (section 5.5).

   With real compatibility data from the supplier it becomes an actual check
   with three honest outcomes: confirmed, contradicted, or unknown. Unknown is
   shown as unknown rather than being dressed up as a yes. */
function FitmentBand({ part, vehicle, t }) {
  const rows = Array.isArray(part.fitment) ? part.fitment : null;

  // No compatibility data at all — say so rather than implying a match.
  if (!rows || rows.length === 0) {
    if (part.fitsAll) {
      return (
        <div className="pill" style={{ display: 'inline-block', marginBottom: 'var(--s3)' }}>
          {t('pdp.fitsYour')} {vehicle.brand} {vehicle.model} {vehicle.year}
        </div>
      );
    }
    return (
      <div className="fit-band fit-unknown">
        <strong>{t('pdp.fitUnknownTitle')}</strong>
        <span>{t('pdp.fitUnknownBody')}</span>
      </div>
    );
  }

  const eq = (a, b) =>
    String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

  const makerHits = rows.filter((r) => eq(r.maker, vehicle.brand));
  const lineHits = makerHits.filter((r) => eq(r.line, vehicle.model));

  // Year is checked against the production window when the data carries one.
  const year = Number(vehicle.year);
  const inWindow = (r) => {
    if (!year) return true;
    const from = r.from ? new Date(r.from).getFullYear() : null;
    const to = r.to ? new Date(r.to).getFullYear() : null;
    if (from && year < from) return false;
    if (to && year > to) return false;
    return true;
  };
  const exact = lineHits.filter(inWindow);

  if (exact.length) {
    return (
      <div className="fit-band fit-yes">
        <strong>{t('pdp.fitYesTitle')}</strong>
        <span>
          {vehicle.brand} {vehicle.model}
          {vehicle.year ? ' ' + vehicle.year : ''}
          {exact[0].configuration ? ' · ' + exact[0].configuration : ''}
        </span>
      </div>
    );
  }

  // Right car, wrong year — worth being specific, since the customer may have
  // simply mis-picked the year.
  if (lineHits.length) {
    return (
      <div className="fit-band fit-maybe">
        <strong>{t('pdp.fitYearTitle')}</strong>
        <span>{t('pdp.fitYearBody')} {lineHits.map((r) => r.configuration).filter(Boolean).slice(0, 3).join(', ')}</span>
      </div>
    );
  }

  return (
    <div className="fit-band fit-no">
      <strong>{t('pdp.fitNoTitle')}</strong>
      <span>
        {t('pdp.fitNoBody')} {rows.slice(0, 3).map((r) => `${r.maker} ${r.line}`).join(', ')}
        {part.fitmentTotal > 3 ? ` +${part.fitmentTotal - 3}` : ''}
      </span>
    </div>
  );
}
