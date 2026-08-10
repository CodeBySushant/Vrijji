import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useI18n } from '../lib/i18n';

const KEY = 'vrijji.vehicle';

export function readVehicle() {
  try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
}

/** Cascading vehicle picker. Each step only appears once the previous one is
 *  answered, so the form never shows a dropdown you cannot yet use. */
export default function VehicleSelector({ compact = false }) {
  const nav = useNavigate();
  const { t } = useI18n();
  const [brands, setBrands] = useState([]);
  const [models, setModels] = useState([]);
  const [years, setYears] = useState([]);
  const [variants, setVariants] = useState([]);
  // boodmo filters parts by configuration id, not by a variant name, so the
  // id has to travel with the vehicle rather than being re-derived later.
  const [configs, setConfigs] = useState([]);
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
      setConfigs(r.configurations || []);
    }).catch(() => {});
  }, [v.brand, v.model]);

  const set = (k) => (e) => {
    const val = e.target.value;
    setV((prev) => {
      const next = { ...prev, [k]: val };
      if (k === 'brand') { next.model = ''; next.year = ''; next.variant = ''; next.configurationId = null; }
      if (k === 'model') { next.year = ''; next.variant = ''; next.configurationId = null; }
      if (k === 'variant') {
        // Mock data has no configurations; boodmo does. Absent id just means
        // the catalogue cannot filter that precisely, which is not an error.
        const hit = configs.find((c) => c.name === val);
        next.configurationId = hit ? hit.id : null;
      }
      return next;
    });
  };

  // The popular set keeps the order the catalogue defines; everything else is
  // sorted so it behaves like an index.
  const popular = brands.filter((b) => b.popular);
  const rest = [...brands.filter((b) => !b.popular)].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  const done = [v.brand, v.model, v.year, v.variant].filter(Boolean).length;
  const ready = done === 4;

  const go = () => {
    sessionStorage.setItem(KEY, JSON.stringify(v));
    nav('/parts');
  };

  return (
    <div className="plate">
      <div className="plate-head">
        <h3>{t('vs.title')}</h3>
        <span>{ready ? t('vs.ready') : `${t('vs.step')} ${done + 1} ${t('vs.of')} 4`}</span>
      </div>

      <div className="plate-body">
        <div className="field">
          <label htmlFor="vs-brand">{t('vs.make')}</label>
          <select id="vs-brand" value={v.brand} onChange={set('brand')}>
            <option value="">{t('vs.chooseMake')}</option>
            {/* Grouped rather than one flat list of 39 — the makers that cover
                most of the Nepal market surface first, the rest stay findable
                alphabetically underneath. */}
            {popular.length > 0 && (
              <optgroup label={t('vs.popularMakes')}>
                {popular.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
              </optgroup>
            )}
            {rest.length > 0 && (
              <optgroup label={t('vs.allMakes')}>
                {rest.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
              </optgroup>
            )}
          </select>
        </div>

        {v.brand && (
          <div className="field step-in">
            <label htmlFor="vs-model">{t('vs.model')}</label>
            <select id="vs-model" value={v.model} onChange={set('model')}>
              <option value="">{t('vs.chooseModel')}</option>
              {models.map((m) => <option key={m.name} value={m.name}>{m.name}</option>)}
            </select>
          </div>
        )}

        {v.model && (
          <div className="field-row step-in">
            <div className="field">
              <label htmlFor="vs-year">{t('vs.year')}</label>
              <select id="vs-year" value={v.year} onChange={set('year')}>
                <option value="">{t('vs.year')}</option>
                {years.map((y) => <option key={y} value={y}>{y}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="vs-variant">{t('vs.engine')}</label>
              <select id="vs-variant" value={v.variant} onChange={set('variant')}>
                <option value="">{t('vs.engine')}</option>
                {variants.map((x) => <option key={x} value={x}>{x}</option>)}
              </select>
            </div>
          </div>
        )}

        <button className="btn btn-primary btn-block btn-lg" disabled={!ready} onClick={go}>
          {ready ? t('vs.go') : t('vs.incomplete')}
        </button>

        {!compact && (
          <p className="dim" style={{ fontSize: 'var(--t-xs)', margin: 0, lineHeight: 1.5 }}>
            {t('vs.help')}
          </p>
        )}
      </div>
    </div>
  );
}
