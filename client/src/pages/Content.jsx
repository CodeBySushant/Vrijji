import { Link } from 'react-router-dom';
import { useI18n } from '../lib/i18n';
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
  const { t } = useI18n();
  const steps = [1, 2, 3, 4].map((n) => [t('home.step' + n), t('home.step' + n + 'b')]);
  return (
    <Page eyebrow={t('home.stepsEyebrow')} title={t('home.stepsTitle')} lede={t('hero.lede')}>
      {steps.map(([tt, b], i) => (
        <Reveal key={tt} delay={i * 60}>
          <div style={{ display: 'grid', gridTemplateColumns: '48px 1fr', gap: 'var(--s3)', paddingBlock: 'var(--s4)', borderBottom: '1px solid var(--line)' }}>
            <span className="mono dim">0{i + 1}</span>
            <div>
              <div style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: 'var(--t-md)', letterSpacing: '-.02em' }}>{tt}</div>
              <p style={{ color: 'var(--ink-2)', margin: '6px 0 0' }}>{b}</p>
            </div>
          </div>
        </Reveal>
      ))}
      <Link to="/parts" className="btn btn-primary btn-lg" style={{ marginTop: 'var(--s6)' }}>{t('vs.go')}</Link>
    </Page>
  );
}

export function Shipping() {
  const { t, modes } = useI18n();
  return (
    <Page eyebrow={t('nav.shipping')} title={t('co.speed')} lede={t('co.freightNote')}>
      {modes.map((m, i) => (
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
      <H>{t('home.stepsTitle')}</H>
      <P>{t('home.step3b')}</P>
    </Page>
  );
}

export function Duties() {
  const { t } = useI18n();
  return (
    <Page eyebrow={t('home.promiseEyebrow')} title={t('home.promiseCta')} lede={t('home.promiseBody')}>
      <H>{t('r.total')}</H>
      <P>{t('r.note')}</P>
      <Link to="/parts" className="btn btn-primary btn-lg" style={{ marginTop: 'var(--s5)' }}>
        {t('search.browse')}
      </Link>
    </Page>
  );
}

export function About() {
  const { t } = useI18n();
  return (
    <Page eyebrow={t('ftr.company')} title="Vrijji" lede={t('ftr.tagline')}>
      <P>{t('hero.lede')}</P>
      <P>{t('home.promiseBody')}</P>
      <H>{t('ftr.call')}</H>
      <P>{t('vs.help')}</P>
      <div className="row" style={{ marginTop: 'var(--s4)' }}>
        <a href="https://wa.me/9779800000000" className="btn btn-primary">{t('ftr.wa')}</a>
        <a href="tel:+9779800000000" className="btn btn-ghost">{t('ftr.call')}</a>
      </div>
    </Page>
  );
}

export function NotFound() {
  const { t } = useI18n();
  return (
    <main className="wrap empty" style={{ paddingBlock: 128 }}>
      <span className="eyebrow" style={{ justifyContent: 'center' }}>404</span>
      <h1 style={{ fontSize: 'var(--t-2xl)', margin: 'var(--s3) 0' }}>{t('nf.title')}</h1>
      <p className="muted">{t('nf.body')}</p>
      <Link to="/" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>{t('common.back')}</Link>
    </main>
  );
}
