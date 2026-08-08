import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';

const KEY = 'vrijji.vehicle';

export function readVehicle() {
  try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
}

/**
 * Cascading vehicle picker. Each step only appears once the previous one is
 * answered, so the form never shows a dropdown you cannot yet use.
 */
export default function VehicleSelector({ compact = false }) {
  const nav = useNavigate();
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [years, setYears] = useState([]);
  const [variants, setVariants] = useState([]);
  const [v, setV] = useState(() => readVehicle() || { brand: '', model: '', year: '', variant: '' });

  useEffect(() => { api.brands().then(setBrands).catch(() => {}); }, []);

  useEffect(() => {
    if (!v.brand) { setModels([]); return; }
    api.models(v.brand).then(setModels).catch(() => {});
  }, [v.brand]);

  useEffect(() => {
    if (!v.brand || !v.model) { setYears([]); setVariants([]); return; }
    api.variants(v.brand, v.model).then((r) => {
      setYears(r.years || []);
      setVariants(r.variants || []);
    }).catch(() => {});
  }, [v.brand, v.model]);

  const set = (k) => (e) => {
    const val = e.target.value;
    setV((prev) => {
      const next = { ...prev, [k]: val };
      if (k === 'brand') { next.model = ''; next.year = ''; next.variant = ''; }
      if (k === 'model') { next.year = ''; next.variant = ''; }
      return next;
    });
  };

  const ready = v.brand && v.model && v.year && v.variant;

  const go = () => {
    sessionStorage.setItem(KEY, JSON.stringify(v));
    nav('/parts');
  };

  return (
    <div className="plate">
      <div className="plate-head">
        <h3>Find parts for your car</h3>
        <span>{ready ? 'ready' : 'step ' + ([v.brand, v.model, v.year, v.variant].filter(Boolean).length + 1) + ' of 4'}</span>
      </div>

      <div className="plate-body">
        <div className="field">
          <label htmlFor="vs-brand">Make</label>
          <select id="vs-brand" value={v.brand} onChange={set('brand')}>
            <option value="">Choose a make</option>
            {brands.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
          </select>
        </div>

        {v.brand && (
          <div className="field step-in">
            <label htmlFor="vs-model">Model</label>
            <select id="vs-model" value={v.model} onChange={set('model')}>
              <option value="">Choose a model</option>
              {models.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
            </select>
          </div>
        )}

        {v.model && (
          <div className="field-row step-in">
            <div className="field">
              <label htmlFor="vs-year">Year</label>
              <select id="vs-year" value={v.year} onChange={set('year')}>
                <option value="">Year</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="vs-variant">Engine</label>
              <select id="vs-variant" value={v.variant} onChange={set('variant')}>
                <option value="">Engine</option>
                {variants.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
          </div>
        )}

        <button className="btn btn-primary btn-block btn-lg" disabled={!ready} onClick={go}>
          {ready ? 'Show parts that fit' : 'Complete all four steps'}
        </button>

        {!compact && (
          <p className="dim" style={{ fontSize: 'var(--t-xs)', margin: 0, lineHeight: 1.5 }}>
            Not sure of the engine? Check the plate under the bonnet, or send us a
            photo of your bluebook on WhatsApp and we will find it.
          </p>
        )}
      </div>
    </div>
  );
}
