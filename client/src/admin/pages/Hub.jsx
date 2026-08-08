import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Head, Table, Panel, Loader, useToast, kg, age, npr } from '../ui';

export default function Hub({ onExpire }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState('');
  const [toast, showToast] = useToast();

  const load = useCallback(() => {
    adminApi.hub()
      .then(setData)
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [onExpire]);

  useEffect(load, [load]);

  const weigh = async (orderNo) => {
    const actualKg = Number(draft[orderNo]);
    if (!(actualKg > 0)) return showToast('Enter the weight off the scale first', 'bad');
    setBusy(orderNo);
    try {
      await adminApi.weigh(orderNo, { actualKg });
      setDraft((d) => ({ ...d, [orderNo]: '' }));
      showToast('Weighed in and received');
      load();
    } catch (e) {
      e.unauthorised ? onExpire() : showToast(e.message, 'bad');
    } finally { setBusy(''); }
  };

  return (
    <>
      {toast}
      <Head label="India leg" title="Hub & weigh-in" />

      <Loader loading={!data && !err} error={err}>
        {data && (
          <>
            <Panel label="Inbound from suppliers" flush>
              <Table
                cols={[
                  { key: 'no', label: 'Order' },
                  { key: 'items', label: 'Items' },
                  { key: 'est', label: 'Estimated', align: 'right' },
                  { key: 'age', label: 'Age', align: 'right' },
                  { key: 'w', label: 'Actual weight', width: '220px' },
                ]}
                empty={data.inbound.length === 0
                  ? 'Nothing in transit to the hub right now.'
                  : null}
              >
                {data.inbound.map((o) => (
                  <tr key={o.orderNo}>
                    <td className="mono">{o.orderNo}</td>
                    <td>
                      {o.items.length} line{o.items.length === 1 ? '' : 's'}
                      <span className="a-sub">{o.items.map((i) => i.name).join(', ')}</span>
                    </td>
                    <td className="right mono">{kg(o.estimatedKg)}</td>
                    <td className="right mono">{age(o.ageHours)}</td>
                    <td>
                      <div className="a-inline-form">
                        <input className="mono" inputMode="decimal" placeholder="0.00"
                               value={draft[o.orderNo] || ''}
                               onChange={(e) => setDraft((d) => ({ ...d, [o.orderNo]: e.target.value }))} />
                        <button className="a-btn a-btn-ghost a-btn-sm"
                                disabled={busy === o.orderNo}
                                onClick={() => weigh(o.orderNo)}>Receive</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </Table>
            </Panel>

            <Panel label="Received at hub" flush>
              <Table
                cols={[
                  { key: 'no', label: 'Order' },
                  { key: 'est', label: 'Estimated', align: 'right' },
                  { key: 'act', label: 'Weighed', align: 'right' },
                  { key: 'var', label: 'Variance', align: 'right' },
                  { key: 'cn', label: 'Consignment' },
                  { key: 'val', label: 'Value', align: 'right' },
                ]}
                empty={data.received.length === 0 ? 'Nothing at the hub yet.' : null}
              >
                {data.received.map((o) => {
                  const over = Math.abs(o.weightVariancePct || 0) > 20;
                  return (
                    <tr key={o.orderNo} className={over ? 'a-row-flag' : ''}>
                      <td className="mono">{o.orderNo}</td>
                      <td className="right mono a-dim">{kg(o.estimatedKg)}</td>
                      <td className="right mono">{kg(o.weighIn?.actualKg)}</td>
                      <td className={'right mono' + (over ? ' a-bad' : '')}>
                        {o.weightVariancePct == null ? '—' : o.weightVariancePct + '%'}
                      </td>
                      <td className="mono a-dim">{o.consignmentRef || 'unpacked'}</td>
                      <td className="right mono">{npr(o.quote.total)}</td>
                    </tr>
                  );
                })}
              </Table>
            </Panel>

            <p className="a-footnote">
              Variance past 20% is flagged because that is the tolerance the
              customer was quoted against. Weighed values are what should
              eventually feed back into the category weight estimates.
            </p>
          </>
        )}
      </Loader>
    </>
  );
}
