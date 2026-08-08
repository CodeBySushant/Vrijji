import { useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { npr, stockLabel, MODES } from '../lib/format';
import { useCart } from '../lib/cart';
import { PartGlyph, PartCard, Receipt } from '../components';
import { readVehicle } from '../components/VehicleSelector';

export default function Product() {
  const { slug } = useParams();
  const nav = useNavigate();
  const cart = useCart();
  const [part, setPart] = useState(null);
  const [quote, setQuote] = useState(null);
  const [qty, setQty] = useState(1);
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState(false);
  const vehicle = readVehicle();

  useEffect(() => {
    setPart(null);
    api.part(slug).then(setPart).catch(() => setPart(false));
  }, [slug]);

  useEffect(() => {
    if (!part) return;
    api.quote([{ slug: part.slug, qty }], 'ROAD').then(setQuote).catch(() => {});
  }, [part, qty]);

  if (part === false) {
    return (
      <main className="wrap empty">
        <h1>We could not find that part</h1>
        <p className="muted">It may have been renamed or removed from the catalogue.</p>
        <Link to="/parts" className="btn btn-primary">Back to the catalogue</Link>
      </main>
    );
  }
  if (!part) return <main className="wrap"><p className="dim mono" style={{ padding: 'var(--s8) 0' }}>Loading…</p></main>;

  const s = stockLabel(part.stock);
  const soldOut = part.stock <= 0;

  const add = () => {
    cart.add(part, qty);
    setAdded(true);
    setTimeout(() => setAdded(false), 2200);
  };

  return (
    <main className="wrap">
      <div className="crumbs">
        <Link to="/">Home</Link> / <Link to={'/parts?category=' + part.category}>{part.category}</Link> / {part.name}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,420px)', gap: 'var(--s7)', alignItems: 'start' }}
           className="pdp-grid">
        {/* Left: the part */}
        <div>
          <div className="part-fig" style={{ borderRadius: 'var(--r-lg)', border: '1px solid var(--line)', aspectRatio: '16/10' }}>
            <PartGlyph category={part.category} size={180} />
          </div>

          <div style={{ marginTop: 'var(--s6)' }}>
            <span className="eyebrow">Specification</span>
            <table className="mono" style={{ width: '100%', borderCollapse: 'collapse', marginTop: 'var(--s3)', fontSize: 'var(--t-sm)' }}>
              <tbody>
                {[
                  ['Brand', part.brand],
                  ['Category', part.category],
                  ['Weight', part.weightKg ? part.weightKg + ' kg' : 'confirming'],
                  ['Availability in India', part.etaDays + ' days to our hub'],
                  ['Part number', 'shown after supplier confirmation'],
                ].map(([k, v]) => (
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
              <span className="eyebrow">Same part, other brands</span>
              <div className="parts-grid" style={{ gridTemplateColumns: 'repeat(3,1fr)', marginTop: 'var(--s3)' }}>
                {part.alternatives.slice(0, 3).map((a) => <PartCard key={a.slug} part={a} />)}
              </div>
            </div>
          )}
        </div>

        {/* Right: buying */}
        <aside style={{ position: 'sticky', top: 92 }}>
          <span className="part-brand">{part.brand}</span>
          <h1 style={{ fontSize: 'var(--t-xl)', margin: 'var(--s2) 0 var(--s3)' }}>{part.name}</h1>

          {vehicle?.brand && (
            <div className="pill" style={{ display: 'inline-block', marginBottom: 'var(--s3)' }}>
              Fits your {vehicle.brand} {vehicle.model} {vehicle.year}
            </div>
          )}

          <div className={'stock ' + s.cls} style={{ marginBottom: 'var(--s4)' }}>{s.text}</div>

          <div style={{ fontFamily: 'var(--mono)', fontSize: '2rem', fontWeight: 500, letterSpacing: '-.02em' }}>
            {npr(quote ? quote.total : part.priceNpr * qty)}
          </div>
          <button
            onClick={() => setOpen((o) => !o)}
            className="mono"
            style={{ background: 'none', border: 0, padding: '6px 0', color: 'var(--green)', cursor: 'pointer', fontSize: 'var(--t-xs)', letterSpacing: '.06em' }}
            aria-expanded={open}
          >
            {open ? '– hide price breakdown' : '+ see price breakdown'}
          </button>

          {open && <div style={{ marginTop: 'var(--s3)' }}><Receipt quote={quote} /></div>}

          <div className="row" style={{ marginTop: 'var(--s5)' }}>
            <div className="field" style={{ width: 104 }}>
              <label htmlFor="qty">Qty</label>
              <select id="qty" value={qty} onChange={(e) => setQty(Number(e.target.value))}>
                {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <button className="btn btn-primary btn-lg" style={{ flex: 1, marginTop: 20 }} disabled={soldOut} onClick={add}>
              {soldOut ? 'Out of stock' : added ? 'Added to cart' : 'Add to cart'}
            </button>
          </div>

          <button
            className="btn btn-dark btn-block btn-lg"
            style={{ marginTop: 'var(--s2)' }}
            disabled={soldOut}
            onClick={() => { cart.add(part, qty); nav('/checkout'); }}
          >
            Buy now, pay on delivery
          </button>

          <div className="card" style={{ marginTop: 'var(--s5)', padding: 'var(--s4)' }}>
            <span className="eyebrow">Choose at checkout</span>
            <div className="stack" style={{ marginTop: 'var(--s3)', gap: 'var(--s2)' }}>
              {MODES.map((m) => (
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
          <span className="eyebrow">Often bought together</span>
          <div className="parts-grid" style={{ marginTop: 'var(--s3)' }}>
            {part.related.map((r) => <PartCard key={r.slug} part={r} />)}
          </div>
        </section>
      )}

      <style>{`
        @media (max-width: 900px) {
          .pdp-grid { grid-template-columns: 1fr !important; gap: var(--s5) !important; }
          .pdp-grid aside { position: static !important; }
        }
      `}</style>
    </main>
  );
}
