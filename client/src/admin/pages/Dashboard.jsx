import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi } from '../api';
import { Head, Metric, Bars, Split, Panel, npr, Loader } from '../ui';

export default function Dashboard({ onExpire }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    adminApi.stats()
      .then(setData)
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [onExpire]);

  return (
    <>
      <Head label="Overview" title="Today" />

      <Loader loading={!data && !err} error={err}>
        {data && <Body data={data} />}
      </Loader>
    </>
  );
}

function Body({ data }) {
  const { totals, series, byMode, byDistrict, pricingLive } = data;

  // Which charges are switched off is the first thing to know each morning:
  // it changes what every price on the storefront actually means.
  const off = Object.entries(pricingLive).filter(([, on]) => !on).map(([k]) => k);

  return (
    <>
      {off.length > 0 && (
        <div className="a-banner">
          <strong>Pricing stages off:</strong> {off.join(', ')}. Landed prices are
          currently the FX conversion only.
          <Link to="/admin/settings">Open pricing</Link>
        </div>
      )}

      <div className="a-metrics">
        <Metric label="Open orders" value={totals.open}
                sub={`${totals.orders} placed all time`} />
        <Metric label="Cash outstanding" value={npr(totals.codOutstandingNpr)}
                sub="not yet collected" tone={totals.codOutstandingNpr > 0 ? 'warn' : undefined} />
        <Metric label="Collected today" value={npr(totals.collectedTodayNpr)} />
        <Metric label="Stalled over 48h" value={totals.stalled}
                sub="still short of the India hub"
                tone={totals.stalled > 0 ? 'bad' : undefined} />
      </div>

      <div className="a-cols-2">
        <Panel label="Order volume · 14 days">
          <Bars data={series} />
          <div className="a-bars-axis mono">
            <span>{series[0]?.day.slice(5)}</span>
            <span>today</span>
          </div>
        </Panel>

        <Panel label="Book value">
          <div className="a-figures">
            <div>
              <span className="a-figure-label">Gross order value</span>
              <span className="a-figure">{npr(totals.gmvNpr)}</span>
            </div>
            <div>
              <span className="a-figure-label">Realised margin</span>
              <span className="a-figure">{npr(totals.marginNpr)}</span>
              {totals.marginNpr === 0 && (
                <span className="a-figure-note">margin stage is off</span>
              )}
            </div>
            <div>
              <span className="a-figure-label">Delivered</span>
              <span className="a-figure">{totals.delivered}</span>
            </div>
          </div>
        </Panel>
      </div>

      <div className="a-cols-2">
        <Panel label="Logistics mode chosen">
          <Split rows={byMode.map((m) => ({ key: m.mode.toLowerCase(), value: m.count }))} />
        </Panel>

        <Panel label="Top districts">
          {byDistrict.length ? (
            <Split rows={byDistrict.map((d) => ({ key: d.district, value: d.count }))} />
          ) : (
            <p className="a-empty">No orders yet.</p>
          )}
        </Panel>
      </div>
    </>
  );
}
