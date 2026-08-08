import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useCart } from '../lib/cart';
import { useAuth } from '../lib/auth';
import { useI18n } from '../lib/i18n';
import { npr } from '../lib/format';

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

/* ---------- Language toggle ---------- */
function LangToggle() {
  const { lang, setLang } = useI18n();
  return (
    <div className="lang" role="group" aria-label="Language">
      <button type="button" className={'lang-opt' + (lang === 'en' ? ' on' : '')}
              onClick={() => setLang('en')} aria-pressed={lang === 'en'}>EN</button>
      <button type="button" className={'lang-opt lang-ne' + (lang === 'ne' ? ' on' : '')}
              onClick={() => setLang('ne')} aria-pressed={lang === 'ne'}>नेपाली</button>
    </div>
  );
}

/* ---------- Account menu ---------- */
function AccountMenu() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => {
    if (!open) return;
    const away = (e) => !ref.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
    };
  }, [open]);

  if (!user) {
    return (
      <Link to="/login" state={{ from: loc.pathname }} className="btn btn-ghost signin-btn">
        {t('nav.signin')}
      </Link>
    );
  }

  const initial = (user.name || user.email || '?').trim().charAt(0).toUpperCase();

  return (
    <div className="acct" ref={ref}>
      <button type="button" className="avatar" onClick={() => setOpen((v) => !v)}
              aria-haspopup="menu" aria-expanded={open} aria-label={t('nav.account')}>
        {user.avatarUrl
          ? <img src={user.avatarUrl} alt="" referrerPolicy="no-referrer" />
          : <span>{initial}</span>}
      </button>

      {open && (
        <div className="acct-menu" role="menu">
          <div className="acct-head">
            <strong>{user.name || t('nav.account')}</strong>
            <span>{user.email}</span>
          </div>
          <Link to="/track" role="menuitem" onClick={() => setOpen(false)}>{t('nav.orders')}</Link>
          <button type="button" role="menuitem"
                  onClick={async () => { setOpen(false); await logout(); nav('/'); }}>
            {t('nav.signout')}
          </button>
        </div>
      )}
    </div>
  );
}

/* ---------- Header ----------
   Order: burger, logo, nav, search, language, cart, account.
   Search is the only flexible element and holds a 200px floor, so the
   controls beside it cannot squeeze it into a stub. Below 1080px the nav
   moves into a drawer to give the search room back. */
export function Header() {
  const { count } = useCart();
  const { t } = useI18n();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => { setMenu(false); }, [loc.pathname]);

  const submit = (e) => {
    e.preventDefault();
    if (q.trim()) { nav('/search?q=' + encodeURIComponent(q.trim())); setMenu(false); }
  };

  const links = [
    ['/parts', t('nav.parts')],
    ['/how-it-works', t('nav.how')],
    ['/shipping', t('nav.shipping')],
    ['/track', t('nav.track')],
  ];

  return (
    <header className="hdr">
      <div className="wrap hdr-inner">
        <button className="burger" onClick={() => setMenu((v) => !v)}
                aria-label="Menu" aria-expanded={menu}>
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6">
            {menu
              ? <path d="M5 5l10 10M15 5L5 15" strokeLinecap="round" />
              : <path d="M3 6h14M3 10h14M3 14h14" strokeLinecap="round" />}
          </svg>
        </button>

        <Link to="/" className="logo" aria-label="Vrijji home">vrijji<i>.</i></Link>

        <nav className="nav">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'on' : '')}>
              {label}
            </NavLink>
          ))}
        </nav>

        <form className="hdr-search" onSubmit={submit} role="search">
          <svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="7" cy="7" r="5" /><path d="M11 11l4 4" strokeLinecap="round" />
          </svg>
          <input value={q} onChange={(e) => setQ(e.target.value)}
                 placeholder={t('search.placeholder')} aria-label={t('search.aria')} />
        </form>

        <LangToggle />

        <Link to="/cart" className="cart-btn" aria-label={t('common.cart')}>
          <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M2 3h2.5l2 10h9l2-7H6" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="8" cy="17" r="1.3" /><circle cx="15" cy="17" r="1.3" />
          </svg>
          {count > 0 && <span className="cart-count">{count}</span>}
        </Link>

        <AccountMenu />
      </div>

      {menu && (
        <div className="drawer">
          <div className="wrap">
            <form onSubmit={submit} role="search" className="drawer-search">
              <input value={q} onChange={(e) => setQ(e.target.value)}
                     placeholder={t('search.placeholder')} aria-label={t('search.aria')} />
            </form>
            <nav>
              {links.map(([to, label]) => (
                <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'on' : '')}>
                  {label}
                </NavLink>
              ))}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}

/* ---------- Footer ---------- */
export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="ftr">
      <div className="wrap">
        <div className="ftr-grid">
          <div>
            <div className="logo" style={{ marginBottom: 'var(--s3)' }}>vrijji<i>.</i></div>
            <p className="muted" style={{ fontSize: 'var(--t-sm)', maxWidth: '34ch', margin: 0 }}>
              {t('ftr.tagline')}
            </p>
          </div>
          <div>
            <h4>{t('ftr.shop')}</h4>
            <ul>
              <li><Link to="/parts">{t('ftr.allParts')}</Link></li>
              <li><Link to="/parts?category=brakes">{t('cat.brakes')}</Link></li>
              <li><Link to="/parts?category=filters">{t('cat.filters')}</Link></li>
              <li><Link to="/parts?category=electrical">{t('cat.electrical')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('ftr.ordering')}</h4>
            <ul>
              <li><Link to="/how-it-works">{t('nav.how')}</Link></li>
              <li><Link to="/shipping">{t('nav.shipping')}</Link></li>
              <li><Link to="/duties">{t('ftr.duties')}</Link></li>
              <li><Link to="/track">{t('nav.track')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('ftr.company')}</h4>
            <ul>
              <li><Link to="/about">{t('ftr.about')}</Link></li>
              <li><a href="tel:+9779800000000">{t('ftr.call')}</a></li>
              <li><a href="https://wa.me/9779800000000">{t('ftr.wa')}</a></li>
            </ul>
          </div>
        </div>
        <div className="ftr-base">
          <span>© {new Date().getFullYear()} Vrijji</span>
          <span>{t('ftr.sourced')}</span>
        </div>
      </div>
    </footer>
  );
}

/* ---------- Stock label ---------- */
export function useStock() {
  const { t } = useI18n();
  return (n) => {
    if (n <= 0) return { cls: 'out', text: t('stock.out') };
    if (n <= 2) return { cls: 'low', text: `${t('stock.low')} ${n} ${t('stock.lowSuffix')}` };
    return { cls: 'in', text: t('stock.in') };
  };
}

/* ---------- Part card ---------- */
export function PartCard({ part }) {
  const { t, tPart } = useI18n();
  const stock = useStock();
  const s = stock(part.stock);

  return (
    <Link to={'/p/' + part.slug} className="part">
      <div className="part-fig"><PartGlyph category={part.category} /></div>
      <div className="part-body">
        <span className="part-brand">{part.brand}</span>
        <span className="part-name">{tPart(part.name)}</span>
        <span className={'stock ' + s.cls}>{s.text}</span>
        <span className="part-price">
          {npr(part.priceNpr)} <small>· {part.etaDays}{t('part.eta')}</small>
        </span>
      </div>
    </Link>
  );
}

/* ---------- Receipt: the signature element ---------- */
export function Receipt({ quote, note = true }) {
  const { t } = useI18n();
  if (!quote) return null;
  return (
    <div className="receipt">
      {quote.breakdown.map((row) => {
        const live = row.always || row.enabled;
        return (
          <div key={row.key} className={'receipt-row' + (live ? '' : ' pending')}>
            <span className="receipt-label">{t('r.' + row.key)}</span>
            <span className="receipt-dots" />
            <span className="receipt-val">{live ? npr(row.npr) : t('r.pending')}</span>
          </div>
        );
      })}
      <div className="receipt-total">
        <span>{t('r.total')}</span>
        <span>{npr(quote.total)}</span>
      </div>
      {note && <p className="receipt-note">{t('r.note')}</p>}
    </div>
  );
}
