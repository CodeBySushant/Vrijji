import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import VehicleSelector from '../components/VehicleSelector';
import CategoryArt from '../components/CategoryArt';
import { readVehicle } from '../components/VehicleSelector';
import ModeIcon from '../components/ModeIcon';
import { useProgressive, LoadMore } from '../components/LoadMore';
import { PartCard, Reveal } from '../components';

export default function Home() {
  const { t, tCat, tCatBlurb, modes } = useI18n();
  const [cats, setCats] = useState([]);
  const [popular, setPopular] = useState([]);

  const vehicle = readVehicle();

  useEffect(() => {
    let cancelled = false;

    api.categories().then((rows) => {
      if (cancelled) return;
      setCats(rows);

      /* The supplier's part listing requires at least one filter — an
       * unfiltered request returns nothing, which left this section as a
       * heading with an empty grid under it. The mock catalogue answered the
       * same call with everything, so it went unnoticed.
       *
       * Until there is real order history to rank by, the honest proxy is a
       * routine-maintenance category: filters and brake parts are what a
       * workshop actually reorders. Scoped to the customer's vehicle when one
       * is set, so the section is useful rather than decorative. */
      const preferred = ['filter', 'brake', 'maintenance', 'service'];
      const pick =
        rows.find((c) => preferred.some((w) => c.name.toLowerCase().includes(w))) || rows[0];
      if (!pick) return;

      api
        .parts({
          category: pick.id,
          configurationId: vehicle?.configurationId || '',
          limit: 8,
          sort: 'price_asc',
        })
        .then((r) => { if (!cancelled) setPopular(r.rows || []); })
        .catch(() => {});
    }).catch(() => {});

    return () => { cancelled = true; };
    // The vehicle only changes through a full navigation, so this is stable.
  }, [vehicle?.configurationId]);

  // Eight is two full rows on desktop and enough to show the range without
  // burying the sections below.
  const shownCats = useProgressive(cats, 8);

  const steps = [
    [t('home.step1'), t('home.step1b')],
    [t('home.step2'), t('home.step2b')],
    [t('home.step3'), t('home.step3b')],
    [t('home.step4'), t('home.step4b')],
  ];

  return (
    <main>
      {/* The photograph carries the promise — Indian parts, Nepali roads — so
          it is a real background rather than a decorative panel. The image is
          bright and empty on the left, which is where the headline sits; the
          scrim below only deepens that, it does not rescue a bad crop. */}
      <section className="hero hero-photo">
        <div className="hero-bg" aria-hidden="true" />
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">{t('hero.eyebrow')}</span>
            <h1>
              {t('hero.title1')}<br />
              {t('hero.title2')} <em>{t('hero.title3')}</em>.
            </h1>
            <span className="hero-rule" aria-hidden="true" />
            <p className="lede">{t('hero.lede')}</p>

            <div className="modes" role="list">
              {modes.map((m) => (
                <div className="mode" role="listitem" key={m.id}>
                  <span className="mode-icon"><ModeIcon id={m.id} /></span>
                  <span>
                    <span className="mode-name">{m.name}</span>
                    <span className="mode-time">{m.time}</span>
                  </span>
                </div>
              ))}
            </div>
          </div>

          <VehicleSelector />
        </div>
      </section>

      <section className="band-sm">
        <div className="wrap">
          <Reveal>
            <div className="between" style={{ marginBottom: 'var(--s4)' }}>
              <div>
                <span className="eyebrow">{t('home.catEyebrow')}</span>
                <h2 style={{ fontSize: 'var(--t-2xl)', marginTop: 'var(--s2)' }}>{t('home.catTitle')}</h2>
              </div>
              <Link to="/parts" className="btn btn-ghost">{t('home.seeAll')}</Link>
            </div>
          </Reveal>

          <Reveal delay={80}>
            <div className="tile-grid">
              {shownCats.items.map((c) => (
                <Link key={c.id} to={'/parts?category=' + c.id} className="tile">
                  <span className="tile-fig"><CategoryArt id={c.id} name={c.name} image={c.image} /></span>
                  <span className="tile-name">{tCat(c)}</span>
                  {tCatBlurb(c) && <span className="tile-blurb">{tCatBlurb(c)}</span>}
                  {/* A supplier catalogue does not return counts; showing
                      "parts" with no number reads like a bug. */}
                  {c.count != null && (
                    <span className="tile-count">{c.count} {t('list.count')}</span>
                  )}
                </Link>
              ))}
            </div>
            <LoadMore control={shownCats} />
          </Reveal>
        </div>
      </section>

      <section className="band dark">
        <div className="wrap">
          <Reveal>
            <span className="eyebrow" style={{ color: '#7FD4A0' }}>{t('home.promiseEyebrow')}</span>
            <h2 style={{ fontSize: 'clamp(1.9rem, 4.4vw, 3rem)', maxWidth: '20ch', marginTop: 'var(--s3)' }}>
              {t('home.promiseTitle')}
            </h2>
            <p style={{ maxWidth: '58ch', marginTop: 'var(--s4)', fontSize: 'var(--t-md)' }}>
              {t('home.promiseBody')}
            </p>
            <Link to="/duties" className="btn btn-primary" style={{ marginTop: 'var(--s5)' }}>
              {t('home.promiseCta')}
            </Link>
          </Reveal>
        </div>
      </section>

      {popular.length > 0 && (
      <section className="band-sm">
        <div className="wrap">
          <Reveal>
            <span className="eyebrow">{t('home.popEyebrow')}</span>
            <h2 style={{ fontSize: 'var(--t-2xl)', marginTop: 'var(--s2)', marginBottom: 'var(--s4)' }}>
              {t('home.popTitle')}
            </h2>
          </Reveal>
          <Reveal delay={80}>
            <div className="parts-grid">
              {popular.map((p) => <PartCard key={p.slug} part={p} />)}
            </div>
          </Reveal>
        </div>
      </section>
      )}

      <section className="band-sm" style={{ background: 'var(--paper-2)' }}>
        <div className="wrap">
          <Reveal>
            <span className="eyebrow">{t('home.stepsEyebrow')}</span>
            <h2 style={{ fontSize: 'var(--t-2xl)', marginTop: 'var(--s2)', marginBottom: 'var(--s5)' }}>
              {t('home.stepsTitle')}
            </h2>
          </Reveal>
          <div className="cat-grid" style={{ background: 'var(--paper)' }}>
            {steps.map(([name, blurb], i) => (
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
