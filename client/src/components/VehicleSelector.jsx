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
      <div className="plate-top">
        <h3>{t('vs.title')}</h3>
        {/* A quiet trust mark, not a badge shouting for attention. Genuine
            sourcing is the whole proposition, so it belongs here. */}
        <span className="plate-badge">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor"
               strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" />
            <path d="M7.5 12.4l3 3 6-6.4" stroke="#fff" />
          </svg>
          {t('vs.genuine')}
        </span>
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

        <button className="btn btn-primary btn-block btn-lg plate-cta"
                disabled={!ready} onClick={go}>
          {ready ? t('vs.go') : t('vs.incomplete')}
          <span className="plate-cta-arrow" aria-hidden="true">&rarr;</span>
        </button>

        {!compact && (
          <a className="plate-whatsapp" href="https://wa.me/9779800000000"
             target="_blank" rel="noreferrer noopener">
            <span className="wa-mark" aria-hidden="true">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
                <path d="M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.945C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 0 1 8.413 3.488 11.824 11.824 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413z" />
              </svg>
            </span>
            <span className="wa-text"><strong>{t('vs.helpLead')}</strong> {t('vs.helpBody')}</span>
          </a>
        )}
      </div>
    </div>
  );
}
