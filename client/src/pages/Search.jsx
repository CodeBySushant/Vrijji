import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';
import { PartCard } from '../components';

export default function Search() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const q = params.get('q') || '';
  const [data, setData] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    api.search(q).then(setData).catch(() => setData({ rows: [], total: 0 })).finally(() => setLoading(false));
  }, [q]);

  return (
    <main className="wrap">
      <div className="crumbs"><Link to="/">{t('common.home')}</Link> / {t('search.title')}</div>
      <h1 style={{ fontSize: 'var(--t-2xl)' }}>&ldquo;{q}&rdquo;</h1>
      <p className="muted" style={{ marginBottom: 'var(--s5)' }}>
        {loading ? t('search.searching') : data.total + ' ' + t('search.found')}
      </p>
      {!loading && data.rows.length === 0 ? (
        <div className="empty">
          <h3>{t('search.noneTitle')}</h3>
          <p className="muted">{t('search.noneBody')}</p>
          <Link to="/parts" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>
            {t('search.browse')}
          </Link>
        </div>
      ) : (
        <div className="parts-grid" style={{ marginBottom: 'var(--s8)' }}>
          {data.rows.map((p) => <PartCard key={p.slug} part={p} />)}
        </div>
      )}
    </main>
  );
}
