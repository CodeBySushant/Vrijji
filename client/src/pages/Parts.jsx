import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { PartCard } from '../components';
import { readVehicle } from '../components/VehicleSelector';
import { useProgressive, LoadMore } from '../components/LoadMore';

export default function Parts() {
  const { t, tCat, tCatBlurb } = useI18n();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const sort = params.get('sort') || '';
  const [cats, setCats] = useState([]);
  const [data, setData] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const vehicle = readVehicle();

  useEffect(() => { api.categories().then(setCats).catch(() => {}); }, []);

  // Scoping to the saved vehicle is what makes the "fits your car" claim real
  // rather than decorative.
  const configurationId = vehicle?.configurationId || '';
  const activeCat = cats.find((c) => c.id === category) || null;

  // 34 category chips wrapped to five rows and pushed the results off screen.
  const shownCats = useProgressive(cats, 7);
  // Results come back a page at a time; reveal them a screenful at a time.
  const shownRows = useProgressive(data.rows, 12);

  useEffect(() => {
    setLoading(true);
    api.parts({ category, sort, configurationId, limit: 60 })
      .then(setData)
      .catch(() => setData({ rows: [], total: 0 }))
      .finally(() => setLoading(false));
  }, [category, sort, configurationId]);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    setParams(next);
  };

  return (
    <main className="wrap">
      <div className="crumbs">
        <Link to="/">{t('common.home')}</Link> / {t('nav.parts')}
        {category ? ' / ' + tCat(cats.find((c) => c.id === category) || category) : ''}
      </div>

      {vehicle?.brand && (
        <div className="pill" style={{ display: 'inline-block', marginBottom: 'var(--s4)' }}>
          {t('list.fits')} {vehicle.brand} {vehicle.model} {vehicle.year} {vehicle.variant}
        </div>
      )}

      <h1 style={{ fontSize: 'var(--t-2xl)', marginBottom: 'var(--s2)' }}>
        {category ? tCat(activeCat || category) : t('list.all')}
      </h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 'var(--s5)' }}>
        {category ? tCatBlurb(activeCat || category) : t('list.allBlurb')}
      </p>

      <div className="between" style={{ marginBottom: 'var(--s4)', flexWrap: 'wrap' }}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className={'btn ' + (category ? 'btn-ghost' : 'btn-dark')}
                  onClick={() => setParam('category', '')}>{t('list.allBtn')}</button>
          {shownCats.items.map((c) => (
            <button key={c.id}
                    className={'btn ' + (category === c.id ? 'btn-dark' : 'btn-ghost')}
                    onClick={() => setParam('category', c.id)}>{tCat(c)}</button>
          ))}
          {/* Inline so the chips and their control read as one group. */}
          {shownCats.hasMore && (
            <button type="button" className="btn btn-quiet"
                    onClick={shownCats.all}>
              {t('list.moreCategories')} <span className="load-more-count">{shownCats.remaining}</span>
            </button>
          )}
          {shownCats.canCollapse && (
            <button type="button" className="btn btn-quiet" onClick={shownCats.reset}>
              {t('common.showLess')}
            </button>
          )}
        </div>
        <div className="field" style={{ minWidth: 190 }}>
          <select value={sort} onChange={(e) => setParam('sort', e.target.value)}
                  aria-label={t('list.sortDefault')}>
            <option value="">{t('list.sortDefault')}</option>
            <option value="price_asc">{t('list.sortAsc')}</option>
            <option value="price_desc">{t('list.sortDesc')}</option>
          </select>
        </div>
      </div>

      {loading ? (
        <p className="dim mono">{t('common.loading')}</p>
      ) : data.rows.length === 0 ? (
        <div className="empty">
          <h3>{t('list.emptyTitle')}</h3>
          <p className="muted">{t('list.emptyBody')}</p>
        </div>
      ) : (
        <>
          <p className="mono dim" style={{ fontSize: 'var(--t-xs)' }}>{data.total} {t('list.count')}</p>
          <div className="parts-grid">
            {shownRows.items.map((p) => <PartCard key={p.slug} part={p} />)}
          </div>
          <LoadMore control={shownRows} className="load-more-lg" />
        </>
      )}
    </main>
  );
}
