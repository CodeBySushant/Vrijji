import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { PartCard } from '../components';

export default function Search() {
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
      <div className="crumbs"><Link to="/">Home</Link> / Search</div>
      <h1 style={{ fontSize: 'var(--t-2xl)' }}>“{q}”</h1>
      <p className="muted" style={{ marginBottom: 'var(--s5)' }}>
        {loading ? 'Searching…' : data.total + ' parts found'}
      </p>
      {!loading && data.rows.length === 0 ? (
        <div className="empty">
          <h3>No match for that</h3>
          <p className="muted">Try the part name on its own — “brake pad”, “alternator”, “clutch”.</p>
          <Link to="/parts" className="btn btn-primary" style={{ marginTop: 'var(--s4)' }}>Browse the catalogue</Link>
        </div>
      ) : (
        <div className="parts-grid" style={{ marginBottom: 'var(--s8)' }}>
          {data.rows.map((p) => <PartCard key={p.slug} part={p} />)}
        </div>
      )}
    </main>
  );
}
