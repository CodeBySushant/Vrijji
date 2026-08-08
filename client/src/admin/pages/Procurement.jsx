import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Head, Table, Panel, Loader, useToast, inr, npr } from '../ui';

export default function Procurement({ onExpire }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();

  const load = useCallback(() => {
    adminApi.procurement()
      .then(setData)
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [onExpire]);

  useEffect(load, [load]);

  // Every order feeding the current buy-list, so one click moves them all to
  // PROCURING once the purchase order actually goes in.
  const orderNos = data
    ? [...new Set(data.rows.flatMap((r) => r.orderNos))]
    : [];

  const markPlaced = async () => {
    setBusy(true);
    try {
      await adminApi.markProcuring(orderNos);
      showToast(`${orderNos.length} orders moved to procuring`);
      load();
    } catch (e) {
      e.unauthorised ? onExpire() : showToast(e.message, 'bad');
    } finally { setBusy(false); }
  };

  const copyList = () => {
    if (!data) return;
    const text = data.rows
      .map((r) => `${r.qty} × ${r.brand} ${r.name}\t${inr(r.unitPriceInr)}`)
      .join('\n');
    navigator.clipboard?.writeText(text)
      .then(() => showToast('Buy-list copied'))
      .catch(() => showToast('Could not reach the clipboard', 'bad'));
  };

  return (
    <>
      {toast}
      <Head label="India leg" title="Procurement">
        {data?.rows.length > 0 && (
          <>
            <button className="a-btn a-btn-ghost" onClick={copyList}>Copy list</button>
            <button className="a-btn a-btn-primary" onClick={markPlaced} disabled={busy}>
              Mark purchase order placed
            </button>
          </>
        )}
      </Head>

      <Loader loading={!data && !err} error={err}>
        {data && (
          <>
            <div className="a-strip">
              <span><b>{data.rows.length}</b> lines to buy</span>
              <span><b>{data.orderCount}</b> customer orders</span>
              <span><b>{inr(data.totalInr)}</b> at supplier cost</span>
              <span className="a-dim">≈ {npr(data.totalInr * 1.6)} at the peg</span>
            </div>

            <Panel label="Consolidated buy-list" flush>
              <Table
                cols={[
                  { key: 'part', label: 'Part' },
                  { key: 'qty', label: 'Qty', align: 'right', width: '80px' },
                  { key: 'unit', label: 'Unit', align: 'right' },
                  { key: 'line', label: 'Line total', align: 'right' },
                  { key: 'for', label: 'For orders' },
                ]}
                empty={data.rows.length === 0
                  ? 'Nothing waiting. Every placed order has already been purchased.'
                  : null}
              >
                {data.rows.map((r) => (
                  <tr key={r.slug}>
                    <td>{r.name}<span className="a-sub">{r.brand} · {r.category}</span></td>
                    <td className="right mono"><b>{r.qty}</b></td>
                    <td className="right mono a-dim">{inr(r.unitPriceInr)}</td>
                    <td className="right mono">{inr(r.unitPriceInr * r.qty)}</td>
                    <td className="mono a-dim a-wrap">{r.orderNos.join(', ')}</td>
                  </tr>
                ))}
              </Table>
            </Panel>

            <p className="a-footnote">
              Grouped by part rather than by order — one row is one purchase
              decision against the supplier. Once the API supports programmatic
              ordering this screen becomes the trigger for it.
            </p>
          </>
        )}
      </Loader>
    </>
  );
}
