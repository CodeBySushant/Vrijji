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

// `category` is a slug in the mock catalogue and a numeric id from the supplier,
// so the numeric case falls back to matching the part or class name instead.
const GLYPH_HINTS = [
  ['brakes', ['brake', 'disc', 'caliper', 'pad']],
  ['filters', ['filter']],
  ['suspension', ['suspension', 'shock', 'strut', 'spring', 'steering', 'arm']],
  ['electrical', ['electric', 'alternator', 'starter', 'battery', 'sensor', 'lamp', 'light', 'bulb', 'wiring']],
  ['cooling', ['radiator', 'cooling', 'coolant', 'thermostat', 'fan', 'condenser']],
  ['transmission', ['clutch', 'gear', 'transmission', 'axle', 'shaft']],
  ['body', ['body', 'bumper', 'door', 'mirror', 'panel', 'glass', 'wiper']],
  ['engine', ['engine', 'belt', 'piston', 'valve', 'gasket', 'oil', 'pump', 'plug']],
];

function glyphKey(category, name) {
  if (GLYPHS[category]) return category;
  const hay = String(name || '').toLowerCase();
  for (const [key, needles] of GLYPH_HINTS) {
    if (needles.some((n) => hay.includes(n))) return key;
  }
  return 'engine';
}

export function PartGlyph({ category, name, size = 96 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 72 72" fill="none"
      stroke="#0F5C2E" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
      opacity="0.6" aria-hidden="true"
    >
      {GLYPHS[glyphKey(category, name)]}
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
  const { user, logout } = useAuth();
  const [q, setQ] = useState('');
  const [menu, setMenu] = useState(false);
  const nav = useNavigate();
  const loc = useLocation();

  useEffect(() => { setMenu(false); }, [loc.pathname]);

  // The drawer is an overlay, so the page behind it must not scroll. Without
  // this the body kept scrolling under the open menu.
  useEffect(() => {
    if (!menu) return;
    const { overflow, paddingRight } = document.body.style;
    // Compensate for the scrollbar so the header does not jump on lock.
    const gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.overflow = 'hidden';
    if (gap > 0) document.body.style.paddingRight = gap + 'px';
    const esc = (e) => e.key === 'Escape' && setMenu(false);
    document.addEventListener('keydown', esc);
    return () => {
      document.body.style.overflow = overflow;
      document.body.style.paddingRight = paddingRight;
      document.removeEventListener('keydown', esc);
    };
  }, [menu]);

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
        <>
          {/* Tapping away closes it, which is what people expect from a drawer. */}
          <div className="drawer-scrim" onClick={() => setMenu(false)} aria-hidden="true" />
          <div className="drawer" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
            <div className="wrap drawer-inner">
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

              {/* Sign in is hidden in the top bar on phones for space, so it has
                  to live here — otherwise there is no way to reach an account
                  on a phone at all. */}
              <div className="drawer-auth">
                {user ? (
                  <>
                    <div className="drawer-user">
                      <span className="drawer-avatar">
                        {(user.name || user.email || '?').trim().charAt(0).toUpperCase()}
                      </span>
                      <span>
                        <strong>{user.name || t('nav.account')}</strong>
                        <small>{user.email}</small>
                      </span>
                    </div>
                    <Link to="/track" className="btn btn-ghost btn-block">{t('nav.orders')}</Link>
                    <button type="button" className="btn btn-ghost btn-block"
                            onClick={async () => { setMenu(false); await logout(); nav('/'); }}>
                      {t('nav.signout')}
                    </button>
                  </>
                ) : (
                  <Link to="/login" state={{ from: loc.pathname }}
                        className="btn btn-primary btn-block">
                    {t('nav.signin')}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </header>
  );
}

/* ---------- Footer ---------- */
/* ---------- Social links ----------
   Three channels, each in its own brand colour. The glyph carries the colour at
   rest and the tile fills with it on hover, so the row reads as premium rather
   than as a strip of grey system icons. Instagram fills with its real gradient
   rather than a flattened pink. Paths are inline because three glyphs do not
   justify an icon dependency.

   WhatsApp leads: it is how Nepali customers actually make contact. */
const SOCIALS = [
  {
    id: 'whatsapp',
    label: 'WhatsApp',
    href: 'https://wa.me/9779800000000',
    brand: '#25D366',
    d: 'M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.945C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 0 1 8.413 3.488 11.824 11.824 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413z',
  },
  {
    id: 'facebook',
    label: 'Facebook',
    href: 'https://facebook.com/vrijji',
    brand: '#1877F2',
    d: 'M24 12.07C24 5.4 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.96.93-1.96 1.89v2.25h3.33l-.53 3.49h-2.8V24C19.61 23.1 24 18.1 24 12.07Z',
  },
  {
    id: 'instagram',
    label: 'Instagram',
    href: 'https://instagram.com/vrijji',
    // Instagram's mark is a gradient, not a flat colour. A single hue would
    // look wrong next to the other two, so the tile carries the real gradient
    // on hover and `brand` is only the mid-tone used for the resting glyph and
    // the shadow tint.
    brand: '#D6249F',
    gradient:
      'linear-gradient(45deg, #F58529 0%, #FEDA77 25%, #DD2A7B 50%, #8134AF 75%, #515BD4 100%)',
    d: 'M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.72 3.72 0 0 1-1.38-.9c-.42-.42-.68-.82-.9-1.38-.16-.42-.36-1.06-.41-2.23-.06-1.27-.07-1.65-.07-4.85s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41 1.27-.06 1.65-.07 4.85-.07M12 0C8.74 0 8.33.01 7.05.07 5.78.13 4.9.33 4.14.63c-.79.3-1.46.72-2.13 1.38A5.9 5.9 0 0 0 .63 4.14c-.3.76-.5 1.64-.56 2.91C.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.06 1.27.26 2.15.56 2.91.3.79.72 1.46 1.38 2.13a5.9 5.9 0 0 0 2.13 1.38c.76.3 1.64.5 2.91.56C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c1.27-.06 2.15-.26 2.91-.56a5.9 5.9 0 0 0 2.13-1.38 5.9 5.9 0 0 0 1.38-2.13c.3-.76.5-1.64.56-2.91.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.06-1.27-.26-2.15-.56-2.91a5.9 5.9 0 0 0-1.38-2.13A5.9 5.9 0 0 0 19.86.63c-.76-.3-1.64-.5-2.91-.56C15.67.01 15.26 0 12 0Zm0 5.84a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32Zm0 10.16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.41-11.85a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88Z',
  },
];

export function Social() {
  return (
    <ul className="socials">
      {SOCIALS.map((s) => (
        <li key={s.id}>
          <a
            href={s.href}
            aria-label={s.label}
            title={s.label}
            target="_blank"
            rel="noreferrer noopener"
            style={{ '--brand': s.brand, ...(s.gradient && { '--brand-fill': s.gradient }) }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"
                 aria-hidden="true" focusable="false">
              <path d={s.d} />
            </svg>
          </a>
        </li>
      ))}
    </ul>
  );
}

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
            <Social />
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
    // null means "we have no stock figure", not "zero". `null <= 0` is true in
    // JavaScript, so the old check marked every supplier part out of stock —
    // the listing looked entirely sold out.
    if (n === null || n === undefined) return { cls: 'unknown', text: t('stock.unknown') };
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
  const [imgFailed, setImgFailed] = useState(false);

  // Supplier parts carry a real photo; the mock catalogue does not. Fall back
  // to the drawn glyph rather than leaving a broken image frame.
  const showImage = part.image && !imgFailed;

  return (
    <Link to={'/p/' + part.slug} className="part">
      <div className="part-fig">
        {showImage ? (
          /* Class artwork is drawn much larger than a product photo and fills
             the frame, which made a generic icon look like the actual item.
             Sized down and muted so it reads as a placeholder. */
          <img src={part.image} alt="" loading="lazy"
               className={'part-photo' + (part.imageIsGeneric ? ' part-photo-generic' : '')}
               onError={() => setImgFailed(true)} />
        ) : (
          <PartGlyph category={part.category} name={part.className || part.name} />
        )}
      </div>
      <div className="part-body">
        <span className="part-brand">{part.brand}</span>
        <span className="part-name">{tPart(part.name)}</span>
        <span className={'stock ' + s.cls}>{s.text}</span>
        <span className="part-price">
          {/* The supplier publishes no price for some parts. Say so plainly
              instead of rendering an empty or zero figure. */}
          {part.priceNpr == null
            ? <em className="price-na">{t('part.priceOnRequest')}</em>
            : npr(part.priceNpr)}
          {/* Delivery estimate comes from a seller offer. Without one, show
              nothing rather than "null days". */}
          {part.etaDays != null && <small>· {part.etaDays}{t('part.eta')}</small>}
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
