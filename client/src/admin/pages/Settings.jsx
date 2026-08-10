import { useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Head, Panel, Field, Toggle, Loader, useToast, npr } from '../ui';

const MODES = [
  ['AIR', 'Air cargo', 5000],
  ['COURIER', 'Express courier', 6000],
  ['ROAD', 'Road transport', 6000],
];

// The HS groups actually likely to move through Vrijji, so the duty table is a
// short list of real categories rather than a free-text field.
const HS_GROUPS = [
  ['8708.30', 'Brakes'],
  ['8708.80', 'Suspension'],
  ['8421.23', 'Filters'],
  ['8511.50', 'Electrical'],
  ['8708.91', 'Cooling'],
  ['8708.93', 'Transmission'],
  ['8512.20', 'Lighting & body'],
];

const CATEGORIES = ['brakes', 'filters', 'suspension', 'engine', 'electrical',
  'cooling', 'transmission', 'body'];

export default function Settings({ onExpire }) {
  const [s, setS] = useState(null);
  const [persisted, setPersisted] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [toast, showToast] = useToast();

  useEffect(() => {
    adminApi.settings()
      .then((r) => { setS(r.settings); setPersisted(r.persisted); })
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [onExpire]);

  const edit = (fn) => {
    setS((prev) => {
      const next = structuredClone(prev);
      fn(next);
      return next;
    });
    setDirty(true);
  };

  const revert = async () => {
    if (!window.confirm('Drop every saved rate and go back to the defaults?')) return;
    setBusy(true);
    try {
      const r = await adminApi.resetSettings();
      setS(r.settings);
      setDirty(false);
      showToast('Back to the code defaults');
    } catch (e) {
      e.unauthorised ? onExpire() : showToast(e.message, 'bad');
    } finally { setBusy(false); }
  };

  const save = async () => {
    setBusy(true);
    try {
      const r = await adminApi.saveSettings({
        fxInrToNpr: s.fxInrToNpr,
        freight: s.freight,
        insurance: s.insurance,
        duty: s.duty,
        excise: s.excise,
        greenTax: s.greenTax,
        vat: s.vat,
        margin: s.margin,
        rounding: s.rounding,
      });
      setS(r.settings);
      setDirty(false);
      showToast(r.persisted
        ? 'Rates saved. Every price on the site uses them now.'
        : 'Rates live now, but they will revert when the server restarts.',
        r.persisted ? 'good' : 'bad');
    } catch (e) {
      e.unauthorised ? onExpire() : showToast(e.message, 'bad');
    } finally { setBusy(false); }
  };

  return (
    <>
      {toast}
      <Head label="Configuration" title="Pricing">
        {dirty && <span className="a-dirty mono">unsaved</span>}
        <button className="a-btn a-btn-ghost" onClick={revert} disabled={busy}>
          Reset to defaults
        </button>
        <button className="a-btn a-btn-primary" onClick={save} disabled={busy || !dirty}>
          {busy ? 'Saving…' : 'Save rates'}
        </button>
      </Head>

      <Loader loading={!s && !err} error={err}>
        {s && (
          <>
            {!persisted && (
              <div className="a-banner">
                <strong>Rates are not being saved.</strong> There is no database
                configured, so anything you change here reverts when the server
                restarts.
              </div>
            )}

            <Worked s={s} />

            <Panel label="Currency">
              <div className="a-cols-2">
                <Field label="INR → NPR"
                       hint="Pegged at 1.60 by Nepal Rastra Bank. Raise it only to bank an FX buffer.">
                  <input className="mono" value={s.fxInrToNpr}
                         onChange={(e) => edit((n) => { n.fxInrToNpr = Number(e.target.value) || 0; })} />
                </Field>
                <Field label="Round up to nearest"
                       hint="Applied once to the final landed figure.">
                  <input className="mono" value={s.rounding}
                         onChange={(e) => edit((n) => { n.rounding = Number(e.target.value) || 1; })} />
                </Field>
              </div>
            </Panel>

            <Panel
              label="Freight"
              actions={
                <Toggle on={s.freight.enabled} label="charge freight"
                        onChange={(v) => edit((n) => { n.freight.enabled = v; })} />
              }
            >
              <Field label="Weight buffer"
                     hint="Multiplier on estimated weight. 1.15 absorbs a 15% underestimate.">
                <input className="mono" style={{ maxWidth: 140 }} value={s.freight.weightBuffer}
                       onChange={(e) => edit((n) => { n.freight.weightBuffer = Number(e.target.value) || 1; })} />
              </Field>

              <table className="a-rates">
                <thead>
                  <tr>
                    <th>Mode</th>
                    <th>Rate per kg (NPR)</th>
                    <th>Minimum charge</th>
                    <th>Volumetric divisor</th>
                  </tr>
                </thead>
                <tbody>
                  {MODES.map(([id, name]) => (
                    <tr key={id}>
                      <td>{name}</td>
                      <td>
                        <input className="mono" value={s.freight.modes[id].ratePerKg}
                               onChange={(e) => edit((n) => {
                                 n.freight.modes[id].ratePerKg = Number(e.target.value) || 0;
                               })} />
                      </td>
                      <td>
                        <input className="mono" value={s.freight.modes[id].minCharge}
                               onChange={(e) => edit((n) => {
                                 n.freight.modes[id].minCharge = Number(e.target.value) || 0;
                               })} />
                      </td>
                      <td>
                        <input className="mono" value={s.freight.modes[id].volumetricDivisor}
                               onChange={(e) => edit((n) => {
                                 n.freight.modes[id].volumetricDivisor = Number(e.target.value) || 5000;
                               })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="a-footnote">
                While freight is off, all three modes quote the same price and the
                mode switcher at checkout changes only the delivery estimate.
              </p>
            </Panel>

            <div className="a-cols-2">
              <Panel
                label="Insurance"
                actions={<Toggle on={s.insurance.enabled} label="apply"
                                 onChange={(v) => edit((n) => { n.insurance.enabled = v; })} />}
              >
                <Field label="Rate on goods value" hint="0.01 is 1%.">
                  <input className="mono" value={s.insurance.rate}
                         onChange={(e) => edit((n) => { n.insurance.rate = Number(e.target.value) || 0; })} />
                </Field>
              </Panel>

              <Panel
                label="VAT"
                actions={<Toggle on={s.vat.enabled} label="apply"
                                 onChange={(v) => edit((n) => { n.vat.enabled = v; })} />}
              >
                <Field label="Rate on CIF plus duty"
                       hint="Nepal VAT is 13%. Leave at 0.13 unless the law changes.">
                  <input className="mono" value={s.vat.rate}
                         onChange={(e) => edit((n) => { n.vat.rate = Number(e.target.value) || 0; })} />
                </Field>
              </Panel>
            </div>

            <Panel
              label="Customs duty"
              actions={<Toggle on={s.duty.enabled} label="apply"
                               onChange={(v) => edit((n) => { n.duty.enabled = v; })} />}
            >
              <Toggle on={s.duty?.useTariff} label="use FY 2083/84 tariff"
                      onChange={(v) => edit((n) => { n.duty.useTariff = v; })} />
              <p className="a-footnote">
                With this on, rates come from the 1,596-line Nepal tariff by HS
                code — 8-digit first, then the 6-digit family. The table below
                still overrides per code.
              </p>
              <Field label="Fallback rate" hint="Used for any HS code the tariff does not cover.">
                <input className="mono" style={{ maxWidth: 140 }} value={s.duty.defaultRate}
                       onChange={(e) => edit((n) => { n.duty.defaultRate = Number(e.target.value) || 0; })} />
              </Field>

              <table className="a-rates">
                <thead><tr><th>HS code</th><th>Group</th><th>Rate</th></tr></thead>
                <tbody>
                  {HS_GROUPS.map(([code, name]) => (
                    <tr key={code}>
                      <td className="mono">{code}</td>
                      <td>{name}</td>
                      <td>
                        <input className="mono" placeholder={String(s.duty.defaultRate)}
                               value={s.duty.byHs[code] ?? ''}
                               onChange={(e) => edit((n) => {
                                 const v = e.target.value;
                                 if (v === '') delete n.duty.byHs[code];
                                 else n.duty.byHs[code] = Number(v) || 0;
                               })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>

            {/* Both arrived with the FY 2083/84 tariff. Excise hits filters at
                5% and batteries at 15%; green tax is new this year and easy to
                miss entirely. Neither was controllable from this screen. */}
            <div className="a-cols-2">
              <Panel
                label="Excise duty"
                actions={<Toggle on={s.excise?.enabled} label="apply"
                                 onChange={(v) => edit((n) => { n.excise.enabled = v; })} />}
              >
                <Toggle on={s.excise?.useTariff} label="use tariff rates"
                        onChange={(v) => edit((n) => { n.excise.useTariff = v; })} />
                <Field label="Fallback rate"
                       hint="Used only when the tariff has no line for the part's HS code.">
                  <input className="mono" value={s.excise?.defaultRate ?? 0}
                         onChange={(e) => edit((n) => { n.excise.defaultRate = Number(e.target.value) || 0; })} />
                </Field>
                <Toggle on={s.excise?.onCif} label="base includes freight"
                        onChange={(v) => edit((n) => { n.excise.onCif = v; })} />
                <p className="a-footnote">
                  Nepal customs practice assesses on CIF. Riddi's production
                  function uses cost instead — turn this off to match it exactly.
                </p>
              </Panel>

              <Panel
                label="Green tax"
                actions={<Toggle on={s.greenTax?.enabled} label="apply"
                                 onChange={(v) => edit((n) => { n.greenTax.enabled = v; })} />}
              >
                <Toggle on={s.greenTax?.useTariff} label="use tariff rates"
                        onChange={(v) => edit((n) => { n.greenTax.useTariff = v; })} />
                <Field label="Fallback rate" hint="Batteries 15%, lighting and plugs 5%.">
                  <input className="mono" value={s.greenTax?.defaultRate ?? 0}
                         onChange={(e) => edit((n) => { n.greenTax.defaultRate = Number(e.target.value) || 0; })} />
                </Field>
                <p className="a-footnote">
                  Introduced in FY 2083/84 and charged on CIF, like customs.
                </p>
              </Panel>
            </div>

            <Panel
              label="Vrijji margin"
              actions={<Toggle on={s.margin.enabled} label="apply"
                               onChange={(v) => edit((n) => { n.margin.enabled = v; })} />}
            >
              <Field label="Default rate on goods value" hint="0.18 is 18%.">
                <input className="mono" style={{ maxWidth: 140 }} value={s.margin.defaultRate}
                       onChange={(e) => edit((n) => { n.margin.defaultRate = Number(e.target.value) || 0; })} />
              </Field>

              <table className="a-rates">
                <thead><tr><th>Category</th><th>Rate override</th></tr></thead>
                <tbody>
                  {CATEGORIES.map((cat) => (
                    <tr key={cat}>
                      <td>{cat}</td>
                      <td>
                        <input className="mono" placeholder={String(s.margin.defaultRate)}
                               value={s.margin.byCategory[cat] ?? ''}
                               onChange={(e) => edit((n) => {
                                 const v = e.target.value;
                                 if (v === '') delete n.margin.byCategory[cat];
                                 else n.margin.byCategory[cat] = Number(v) || 0;
                               })} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Panel>

            <p className="a-footnote">
              {persisted
                ? 'Saved rates are written to the database and reloaded on every boot, so an edit here survives a restart or a redeploy.'
                : 'No database is configured, so these rates live only in the running server and revert on restart. Point DATABASE_URL at MySQL to make them stick.'}
            </p>
          </>
        )}
      </Loader>
    </>
  );
}

/* ---------- Live worked example, so a rate change is never abstract ---------- */
function Worked({ s }) {
  const goodsInr = 1200;
  const weightKg = 1.2;
  const mode = 'AIR';

  const goods = goodsInr * s.fxInrToNpr;
  const chargeable = weightKg * s.freight.weightBuffer;
  const m = s.freight.modes[mode];
  const freight = s.freight.enabled
    ? Math.max(chargeable * m.ratePerKg, m.minCharge) : 0;
  const insurance = s.insurance.enabled ? goods * s.insurance.rate : 0;
  const cif = goods + freight + insurance;
  const duty = s.duty.enabled ? cif * (s.duty.byHs['8708.30'] ?? s.duty.defaultRate) : 0;
  const vat = s.vat.enabled ? (cif + duty) * s.vat.rate : 0;
  const margin = s.margin.enabled
    ? goods * (s.margin.byCategory.brakes ?? s.margin.defaultRate) : 0;
  const total = Math.ceil((cif + duty + vat + margin) / s.rounding) * s.rounding;

  const rows = [
    ['Goods · ₹1,200 at the peg', goods, true],
    ['Air freight · 1.2 kg buffered', freight, s.freight.enabled],
    ['Insurance', insurance, s.insurance.enabled],
    ['Customs duty', duty, s.duty.enabled],
    ['VAT', vat, s.vat.enabled],
    ['Vrijji margin', margin, s.margin.enabled],
  ];

  return (
    <Panel label="Worked example · front brake pad set by air">
      <div className="a-receipt">
        {rows.map(([l, v, on]) => (
          <div key={l} className={'a-receipt-row' + (on ? '' : ' off')}>
            <span>{l}</span>
            <span className="mono">{on ? npr(v) : 'off'}</span>
          </div>
        ))}
        <div className="a-receipt-total">
          <span>Customer pays</span><span className="mono">{npr(total)}</span>
        </div>
      </div>
      <p className="a-footnote">
        Recalculates as you type, before you save. The engine on the server runs
        the identical sequence.
      </p>
    </Panel>
  );
}
