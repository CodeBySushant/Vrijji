import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { MODES } from '../lib/format';
import VehicleSelector from '../components/VehicleSelector';
import { PartCard, Reveal } from '../components';

export default function Home() {
  const [cats, setCats] = useState([]);
  const [popular, setPopular] = useState([]);

  useEffect(() => {
    api.categories().then(setCats).catch(() => {});
    api.parts({ limit: 8, sort: 'price_asc' })
      .then((r) => setPopular(r.rows))
      .catch(() => {});
  }, []);

  return (
    <main>
      {/* Hero — the thesis: a car in Nepal, a part in India, one price */}
      <section className="hero">
        <div className="wrap hero-grid">
          <div>
            <span className="eyebrow">India to Nepal · genuine parts</span>
            <h1>
              The part is in India.<br />
              Your car is <em>here</em>.
            </h1>
            <p className="lede">
              Order any genuine spare part from India's largest catalogue and we
              bring it to your ward. You see one price in rupees, choose how fast
              it travels, and pay cash when it reaches your hand.
            </p>

            <div className="modes" role="list">
              {MODES.map((m) => (
                <div className="mode" role="listitem" key={m.id}>
                  <div className="mode-name">{m.name}</div>
                  <div className="mode-time">{m.time}</div>
                </div>
              ))}
            </div>
          </div>

          <VehicleSelector />
        </div>
      </section>

      {/* Categories */}
      <section className="band-sm">
        <div className="wrap">
          <Reveal>
            <div className="between" style={{ marginBottom: 'var(--s4)' }}>
              <div>
                <span className="eyebrow">Catalogue</span>
                <h2 style={{ fontSize: 'var(--t-2xl)', marginTop: 'var(--s2)' }}>
                  Browse by what broke
                </h2>
              </div>
              <Link to="/parts" className="btn btn-ghost">See everything</Link>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="cat-grid">
              {cats.map((c) => (
                <Link key={c.id} to={'/parts?category=' + c.id} className="cat">
                  <div>
                    <div className="cat-name">{c.name}</div>
                    <div className="cat-blurb">{c.blurb}</div>
                  </div>
                  <div className="cat-count">{c.count} parts</div>
                </Link>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* The price promise — dark band, the one place we raise our voice */}
      <section className="band dark">
        <div className="wrap">
          <Reveal>
            <span className="eyebrow" style={{ color: '#7FD4A0' }}>The price you see</span>
            <h2 style={{ fontSize: 'clamp(1.9rem, 4.4vw, 3rem)', maxWidth: '18ch', marginTop: 'var(--s3)' }}>
              Nothing gets added at your door.
            </h2>
            <p style={{ maxWidth: '54ch', marginTop: 'var(--s4)', fontSize: 'var(--t-md)' }}>
              Importing a part into Nepal usually means an unclear price, a phone
              call about customs, and a bigger number than you agreed to. Every
              Vrijji price opens into a line-by-line list showing exactly what you
              are paying for. If a charge is not on that list, you do not pay it.
            </p>
            <Link to="/duties" className="btn btn-primary" style={{ marginTop: 'var(--s5)' }}>
              See how a price is built
            </Link>
          </Reveal>
        </div>
      </section>

      {/* Popular parts */}
      <section className="band-sm">
        <div className="wrap">
          <Reveal>
            <span className="eyebrow">Moving fast</span>
            <h2 style={{ fontSize: 'var(--t-2xl)', marginTop: 'var(--s2)', marginBottom: 'var(--s4)' }}>
              What Nepal is ordering
            </h2>
          </Reveal>
          <Reveal delay={80}>
            <div className="parts-grid">
              {popular.map((p) => <PartCard key={p.slug} part={p} />)}
            </div>
          </Reveal>
        </div>
      </section>

      {/* How it works — a real sequence, so numbering earns its place */}
      <section className="band-sm" style={{ background: 'var(--paper-2)' }}>
        <div className="wrap">
          <Reveal>
            <span className="eyebrow">Order to doorstep</span>
            <h2 style={{ fontSize: 'var(--t-2xl)', marginTop: 'var(--s2)', marginBottom: 'var(--s5)' }}>
              Four steps, two countries
            </h2>
          </Reveal>
          <div className="cat-grid" style={{ background: 'var(--paper)' }}>
            {[
              ['You order', 'Pick the part, pick how fast it travels, give us your ward and phone number.'],
              ['We buy in India', 'We place your order with our supplier the same day and it comes to our Delhi hub.'],
              ['It crosses over', 'Everything for your order ships together, clears customs, and enters Nepal.'],
              ['You pay cash', 'It reaches your address. Check it, then hand over the money.'],
            ].map(([name, blurb], i) => (
              <Reveal key={name} delay={i * 70} className="cat" as="div">
                <div>
                  <div className="cat-count" style={{ marginBottom: 'var(--s2)' }}>0{i + 1}</div>
                  <div className="cat-name">{name}</div>
                  <div className="cat-blurb">{blurb}</div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
