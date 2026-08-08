import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useCart } from '../lib/cart';
import { npr, stockLabel } from '../lib/format';

/* ------------------------------------------------------------------
   PartGlyph — line-drawn category marks, in the spirit of a workshop
   parts plate. Stands in for photography until boodmo confirms image
   rights, and is deliberately schematic rather than decorative.
------------------------------------------------------------------ */
const GLYPHS = {
  brakes: (
    <>
      <circle cx="36" cy="36" r="24" />
      <circle cx="36" cy="36" r="9" />
      <path d="M36 12v8M36 52v8M12 36h8M52 36h8" />
    </>
  ),
  filters: (
    <>
      <path d="M22 16h28v10l-6 6v24H28V32l-6-6z" />
      <path d="M28 38h16M28 46h16" />
    </>
  ),
  suspension: (
    <>
      <path d="M36 8v12" />
      <path d="M26 20c10 4 10 4 20 0M26 28c10 4 10 4 20 0M26 36c10 4 10 4 20 0M26 44c10 4 10 4 20 0" />
      <path d="M36 48v16" />
      <circle cx="36" cy="66" r="4" />
    </>
  ),
  engine: (
    <>
      <rect x="14" y="24" width="34" height="26" rx="3" />
      <path d="M48 32h10v12H48M22 24v-8h8v8M34 24v-8h8v8" />
      <path d="M14 50v6h34v-6" />
    </>
  ),
  electrical: (
    <>
      <circle cx="36" cy="36" r="20" />
      <path d="M38 24l-10 15h8l-2 10 10-15h-8z" />
    </>
  ),
  cooling: (
    <>
      <rect x="14" y="18" width="44" height="36" rx="3" />
      <path d="M22 18v36M30 18v36M38 18v36M46 18v36" />
      <path d="M14 26h44M14 46h44" />
    </>
  ),
  transmission: (
    <>
      <circle cx="36" cy="36" r="18" />
      <circle cx="36" cy="36" r="6" />
      <path d="M36 18v-6M36 60v-6M18 36h-6M60 36h-6M23 23l-4-4M53 53l4 4M23 49l-4 4M53 19l4-4" />
    </>
  ),
  body: (
    <>
      <path d="M10 44l6-14h40l6 14v10H10z" />
      <circle cx="22" cy="54" r="5" />
      <circle cx="50" cy="54" r="5" />
      <path d="M20 30l4-8h24l4 8" />
    </>
  ),
};

export function PartGlyph({ category, size = 96 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 72 72" fill="none"
      stroke="#0F5C2E" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
      opacity="0.6" aria-hidden="true"
    >
      {GLYPHS[category] || GLYPHS.engine}
    </svg>
  );
}

/* ---------- Scroll reveal ---------- */
export function Reveal({ children, delay = 0, as: Tag = 'div', ...rest }) {
  const ref = useRef(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => e.isIntersecting && (setSeen(true), io.disconnect()),
      { rootMargin: '0px 0px -60px 0px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={'reveal' + (seen ? ' seen' : '')}
         style={{ transitionDelay: delay + 'ms' }} {...rest}>
      {children}
    </Tag>
  );
}

/* ---------- Header ---------- */
export function Header() {
  const { count } = useCart();
  const [q, setQ] = useState('');
  const nav = useNavigate();

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) nav('/search?q=' + encodeURIComponent(q.trim()));
  };

  return (
    <>
      <div className="ticker">
        <div className="wrap ticker-inner">
          <span>Delivering to all 7 provinces</span>
          <span>Pay cash when it arrives</span>
          <span>Priced in rupees at <b>1 INR = 1.60 NPR</b></span>
        </div>
      </div>

      <header className="hdr">
        <div className="wrap hdr-inner">
          <Link to="/" className="logo" aria-label="Vrijji home">
            vrijji<i>.</i>
          </Link>

          <nav className="nav">
            <NavLink to="/parts" className={({ isActive }) => (isActive ? 'on' : '')}>Parts</NavLink>
            <NavLink to="/how-it-works" className={({ isActive }) => (isActive ? 'on' : '')}>How it works</NavLink>
            <NavLink to="/shipping" className={({ isActive }) => (isActive ? 'on' : '')}>Shipping</NavLink>
            <NavLink to="/track" className={({ isActive }) => (isActive ? 'on' : '')}>Track order</NavLink>
          </nav>

          <form className="hdr-search" onSubmit={submit} role="search">
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
              <circle cx="7" cy="7" r="5" /><path d="M11 11l4 4" strokeLinecap="round" />
            </svg>
            <input
              value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Search a part — brake pad, filter, alternator"
              aria-label="Search parts"
            />
          </form>

          <Link to="/cart" className="cart-btn" aria-label={`Cart, ${count} items`}>
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M2 3h2.5l2 10h9l2-7H6" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="8" cy="17" r="1.3" /><circle cx="15" cy="17" r="1.3" />
            </svg>
            {count > 0 && <span className="cart-count">{count}</span>}
          </Link>
        </div>
      </header>
    </>
  );
}

/* ---------- Footer ---------- */
export function Footer() {
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-grid">
          <div>
            <div className="logo" style={{ marginBottom: 'var(--s3)' }}>vrijji<i>.</i></div>
            <p className="muted" style={{ fontSize: 'var(--t-sm)', maxWidth: '34ch', margin: 0 }}>
              Genuine spare parts from India, delivered to your ward in Nepal.
              One price, no surprises at the door.
            </p>
          </div>
          <div>
            <h4>Shop</h4>
            <ul>
              <li><Link to="/parts">All parts</Link></li>
              <li><Link to="/parts?category=brakes">Brakes</Link></li>
              <li><Link to="/parts?category=filters">Filters</Link></li>
              <li><Link to="/parts?category=electrical">Electrical</Link></li>
            </ul>
          </div>
          <div>
            <h4>Ordering</h4>
            <ul>
              <li><Link to="/how-it-works">How it works</Link></li>
              <li><Link to="/shipping">Shipping options</Link></li>
              <li><Link to="/duties">Duties and taxes</Link></li>
              <li><Link to="/track">Track an order</Link></li>
            </ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              <li><Link to="/about">About Vrijji</Link></li>
              <li><a href="tel:+9779800000000">Call us</a></li>
              <li><a href="https://wa.me/9779800000000">WhatsApp</a></li>
            </ul>
          </div>
        </div>
        <div className="ftr-base">
          <span>© {new Date().getFullYear()} Vrijji</span>
          <span>Sourced through boodmo.com, India</span>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Part card ---------- */
export function PartCard({ part }) {
  const s = stockLabel(part.stock);
  return (
    <Link to={'/p/' + part.slug} className="part">
      <div className="part-fig"><PartGlyph category={part.category} /></div>
      <div className="part-body">
        <span className="part-brand">{part.brand}</span>
        <span className="part-name">{part.name}</span>
        <span className={'stock ' + s.cls}>{s.text}</span>
        <span className="part-price">
          {npr(part.priceNpr)} <small>· {part.etaDays}d in India</small>
        </span>
      </div>
    </Link>
  );
}

/* ---------- Receipt: the signature element ---------- */
export function Receipt({ quote, note = true }) {
  if (!quote) return null;
  return (
    <div className="receipt">
      {quote.breakdown.map((row) => {
        const live = row.always || row.enabled;
        return (
          <div key={row.key} className={'receipt-row' + (live ? '' : ' pending')}>
            <span className="receipt-label">{row.label}</span>
            <span className="receipt-dots" />
            <span className="receipt-val">
              {live ? npr(row.npr) : 'not yet applied'}
            </span>
          </div>
        );
      })}
      <div className="receipt-total">
        <span>You pay</span>
        <span>{npr(quote.total)}</span>
      </div>
      {note && (
        <p className="receipt-note">
          Converted from the Indian price at {quote.fxRate} NPR to the rupee.
          Shipping, customs duty and VAT are not charged on this order yet —
          when they are, every one of them will appear on this list before you confirm.
        </p>
      )}
    </div>
  );
}
