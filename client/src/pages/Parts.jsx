import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { PartCard } from '../components';
import { readVehicle } from '../components/VehicleSelector';

export default function Parts() {
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || '';
  const sort = params.get('sort') || '';
  const [cats, setCats] = useState([]);
  const [data, setData] = useState({ rows: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const vehicle = readVehicle();

  useEffect(() => { api.categories().then(setCats).catch(() => {}); }, []);

  useEffect(() => {
    setLoading(true);
    api.parts({ category, sort, limit: 60 })
      .then(setData)
      .catch(() => setData({ rows: [], total: 0 }))
      .finally(() => setLoading(false));
  }, [category, sort]);

  const active = cats.find((c) => c.id === category);

  const setParam = (k, v) => {
    const next = new URLSearchParams(params);
    v ? next.set(k, v) : next.delete(k);
    setParams(next);
  };

  return (
    <main className="wrap">
      <div className="crumbs">
        <Link to="/">Home</Link> / Parts{active ? ' / ' + active.name : ''}
      </div>

      {vehicle?.brand && (
        <div className="pill" style={{ display: 'inline-block', marginBottom: 'var(--s4)' }}>
          Fits {vehicle.brand} {vehicle.model} {vehicle.year} {vehicle.variant}
        </div>
      )}

      <h1 style={{ fontSize: 'var(--t-2xl)', marginBottom: 'var(--s2)' }}>
        {active ? active.name : 'All parts'}
      </h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 'var(--s5)' }}>
        {active ? active.blurb : 'Everything we can source from India, priced in Nepali rupees.'}
      </p>

      <div className="between" style={{ marginBottom: 'var(--s4)', flexWrap: 'wrap' }}>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button
            className={'btn ' + (category ? 'btn-ghost' : 'btn-dark')}
            onClick={() => setParam('category', '')}
          >All</button>
          {cats.map((c) => (
            <button key={c.id}
              className={'btn ' + (category === c.id ? 'btn-dark' : 'btn-ghost')}
              onClick={() => setParam('category', c.id)}
            >{c.name}</button>
          ))}
        </div>
        <div className="field" style={{ minWidth: 180 }}>
          <select value={sort} onChange={(e) => setParam('sort', e.target.value)} aria-label="Sort parts">
            <option value="">Sort: default</option>
            <option value="price_asc">Price: low to high</option>
            <option value="price_desc">Price: high to low</option>
          </select>
        </div>
      </div>

      {loading ? (
        <p className="dim mono">Loading parts…</p>
      ) : data.rows.length === 0 ? (
        <div className="empty">
          <h3>Nothing here yet</h3>
          <p className="muted">Try another category, or tell us the part and we will source it.</p>
        </div>
      ) : (
        <>
          <p className="mono dim" style={{ fontSize: 'var(--t-xs)' }}>{data.total} parts</p>
          <div className="parts-grid" style={{ marginBottom: 'var(--s8)' }}>
            {data.rows.map((p) => <PartCard key={p.slug} part={p} />)}
          </div>
        </>
      )}
    </main>
  );
}
