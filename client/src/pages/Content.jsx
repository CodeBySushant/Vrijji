import { Link } from 'react-router-dom';
import { MODES } from '../lib/format';
import { Reveal } from '../components';

function Page({ eyebrow, title, lede, children }) {
  return (
    <main className="wrap" style={{ maxWidth: 780, paddingBlock: 'var(--s8)' }}>
      <span className="eyebrow">{eyebrow}</span>
      <h1 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', margin: 'var(--s3) 0 var(--s4)' }}>{title}</h1>
      {lede && <p style={{ fontSize: 'var(--t-md)', color: 'var(--ink-2)', marginBottom: 'var(--s6)' }}>{lede}</p>}
      {children}
    </main>
  );
}

const H = ({ children }) => (
  <h2 style={{ fontSize: 'var(--t-lg)', marginTop: 'var(--s6)', marginBottom: 'var(--s3)' }}>{children}</h2>
);
const P = ({ children }) => (
  <p style={{ color: 'var(--ink-2)', marginBottom: 'var(--s3)' }}>{children}</p>
);

export function HowItWorks() {
  return (
    <Page
      eyebrow="Ordering"
      title="How a part gets from India to your ward"
      lede="Four steps, two countries, and one price you agree to before anything moves."
    >
      {[
        ['You place the order',
         'Pick your car, find the part, choose how fast it should travel, and give us your ward and phone number. Nothing is charged yet.'],
        ['We call you',
         'Before we spend anything we ring you to confirm the part and the address. This is where we catch a wrong fitment, not after it has crossed a border.'],
        ['We buy it in India',
         'We place the order with our supplier and it comes to our hub near Delhi. If your order has several parts from different sellers, we hold them until all of them arrive so you get one delivery, not four.'],
        ['It crosses over',
         'Your shipment is packed, documented and sent by the method you chose. It clears customs and enters Nepal.'],
        ['You pay at the door',
         'A rider brings it to your address. Open it, check it, then hand over the cash. If the wrong part arrived, do not accept it — tell the rider and we sort it out.'],
      ].map(([t, b], i) => (
        <Reveal key={t} delay={i * 60}>
          <div style={{ display: 'grid', gridTemplateColumns: '48px 1fr', gap: 'var(--s3)', paddingBlock: 'var(--s4)', borderBottom: '1px solid var(--line)' }}>
            <span className="mono dim">0{i + 1}</span>
            <div>
              <div style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: 'var(--t-md)', letterSpacing: '-.02em' }}>{t}</div>
              <p style={{ color: 'var(--ink-2)', margin: '6px 0 0' }}>{b}</p>
            </div>
          </div>
        </Reveal>
      ))}
      <Link to="/parts" className="btn btn-primary btn-lg" style={{ marginTop: 'var(--s6)' }}>
        Find your part
      </Link>
    </Page>
  );
}

export function Shipping() {
  return (
    <Page
      eyebrow="Shipping"
      title="Three ways to bring it across"
      lede="A brake pad and a bumper should not travel the same way. You choose the trade-off between speed and cost."
    >
      {MODES.map((m, i) => (
        <Reveal key={m.id} delay={i * 60}>
          <div className="card" style={{ marginBottom: 'var(--s3)' }}>
            <div className="between">
              <h2 style={{ fontSize: 'var(--t-lg)' }}>{m.name}</h2>
              <span className="pill">{m.time}</span>
            </div>
            <p style={{ color: 'var(--ink-2)', margin: 'var(--s2) 0 0' }}>{m.note}</p>
          </div>
        </Reveal>
      ))}

      <H>Where we deliver</H>
      <P>
        All seven provinces. Kathmandu Valley, Pokhara, Butwal, Birgunj, Biratnagar,
        Dharan and Dhangadhi are on our regular routes. Remote wards take a few extra
        days and we will tell you at checkout, not afterwards.
      </P>

      <H>Restrictions</H>
      <P>
        Batteries and pressurised items cannot travel by air. If your cart contains one,
        the air option will be unavailable and we will say why.
      </P>
    </Page>
  );
}

export function Duties() {
  return (
    <Page
      eyebrow="Pricing"
      title="How a price is built"
      lede="Every price on this site opens into a line-by-line list. Here is what each line means."
    >
      <H>The exchange rate</H>
      <P>
        The Nepali rupee is fixed against the Indian rupee at 1.60. That rate does not
        move with the market, so the conversion on your order is the same today as it
        was last month. An Indian price of 1,000 rupees becomes 1,600 here.
      </P>

      <H>What we charge today</H>
      <P>
        Right now you pay the converted part price and nothing else. Shipping, customs
        duty, VAT and our service fee are not being charged on orders placed during
        this period.
      </P>

      <H>What will be added later</H>
      <P>
        When our freight rates and customs process go live, four more lines will appear
        on your price breakdown: shipping for the method you chose, customs duty,
        13 percent VAT, and our service fee. Every one of them will be visible on the
        breakdown before you confirm. Nothing will ever be collected at your door that
        you did not see on that list.
      </P>

      <H>Why this matters</H>
      <P>
        Importing a part into Nepal usually ends with a phone call about a charge nobody
        mentioned. That call is the reason this page exists.
      </P>

      <Link to="/parts" className="btn btn-primary btn-lg" style={{ marginTop: 'var(--s5)' }}>
        Browse the catalogue
      </Link>
    </Page>
  );
}

export function About() {
  return (
    <Page
      eyebrow="Company"
      title="Vrijji"
      lede="We bring genuine Indian spare parts into Nepal, with the price settled before anything moves."
    >
      <P>
        India has the largest organised spare parts catalogue in the region. Nepal does
        not. The result is that Nepali car owners and workshops pay more, wait longer,
        and often cannot tell a genuine part from a copy.
      </P>
      <P>
        Vrijji connects the two. We source through boodmo.com, India's largest online
        parts marketplace, consolidate orders at our hub near Delhi, and handle the
        crossing, the customs and the last mile to your ward.
      </P>
      <P>
        You get a real catalogue, one honest price, a choice of how fast it travels,
        and the ability to pay cash when it arrives.
      </P>

      <H>Talk to us</H>
      <P>
        Call or message on WhatsApp. Send a photo of your bluebook or the old part and
        we will identify it for you.
      </P>
      <div className="row" style={{ marginTop: 'var(--s4)' }}>
        <a href="https://wa.me/9779800000000" className="btn btn-primary">WhatsApp us</a>
        <a href="tel:+9779800000000" className="btn btn-ghost">Call</a>
      </div>
    </Page>
  );
}

export function NotFound() {
  return (
    <main className="wrap empty" style={{ paddingBlock: 'var(--s9, 128px)' }}>
      <span className="eyebrow" style={{ justifyContent: 'center' }}>404</span>
      <h1 style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s3) 0' }}>That page is not here</h1>
      <p className="muted">The link may be old, or the part may have moved.</p>
      <Link to="/" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>Back to the shop</Link>
    </main>
  );
}
