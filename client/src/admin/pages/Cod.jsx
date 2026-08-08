import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Head, Table, Panel, Metric, Chip, Loader, useToast, npr, when } from '../ui';

export default function Cod({ onExpire }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [draft, setDraft] = useState({});
  const [busy, setBusy] = useState('');
  const [toast, showToast] = useToast();

  const load = useCallback(() => {
    adminApi.cod()
      .then(setData)
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [onExpire]);

  useEffect(load, [load]);

  const collect = async (row) => {
    const d = draft[row.orderNo] || {};
    // Default to the full amount due — the common case is exact collection,
    // and typing the figure again invites transcription errors.
    const amount = d.amount === '' || d.amount == null ? row.expectedNpr : Number(d.amount);
    if (!(amount >= 0)) return showToast('That amount does not look right', 'bad');
    if (!d.agent?.trim()) return showToast('Record who collected the cash', 'bad');

    setBusy(row.orderNo);
    try {
      await adminApi.collect(row.orderNo, { collectedNpr: amount, collectedBy: d.agent.trim() });
      setDraft((p) => ({ ...p, [row.orderNo]: {} }));
      showToast('Cash recorded against ' + row.orderNo);
      load();
    } catch (e) {
      e.unauthorised ? onExpire() : showToast(e.message, 'bad');
    } finally { setBusy(''); }
  };

  const edit = (no, key) => (e) =>
    setDraft((p) => ({ ...p, [no]: { ...p[no], [key]: e.target.value } }));

  const pending = data?.rows.filter((r) => r.collectedNpr == null) || [];
  const settled = data?.rows.filter((r) => r.collectedNpr != null) || [];

  return (
    <>
      {toast}
      <Head label="Nepal leg" title="Cash ledger" />

      <Loader loading={!data && !err} error={err}>
        {data && (
          <>
            <div className="a-metrics">
              <Metric label="Expected on the book" value={npr(data.summary.expectedNpr)} />
              <Metric label="Collected" value={npr(data.summary.collectedNpr)} />
              <Metric label="Outstanding" value={npr(data.summary.outstandingNpr)}
                      sub={`${pending.length} orders`}
                      tone={data.summary.outstandingNpr > 0 ? 'warn' : undefined} />
              <Metric label="Variance" value={npr(data.summary.varianceNpr)}
                      sub="collected less expected"
                      tone={data.summary.varianceNpr < 0 ? 'bad' : undefined} />
            </div>

            {data.byAgent.length > 0 && (
              <Panel label="Cash held per agent">
                <div className="a-agents">
                  {data.byAgent.map((a) => (
                    <div key={a.agent} className="a-agent">
                      <span className="a-agent-name">{a.agent}</span>
                      <span className="mono">{npr(a.npr)}</span>
                    </div>
                  ))}
                </div>
              </Panel>
            )}

            <Panel label="Awaiting collection" flush>
              <Table
                cols={[
                  { key: 'no', label: 'Order' },
                  { key: 'cust', label: 'Customer' },
                  { key: 'dist', label: 'District' },
                  { key: 'st', label: 'Status' },
                  { key: 'due', label: 'Due', align: 'right' },
                  { key: 'act', label: 'Record collection', width: '300px' },
                ]}
                empty={pending.length === 0 ? 'Every order is settled.' : null}
              >
                {pending.map((r) => (
                  <tr key={r.orderNo}>
                    <td className="mono">{r.orderNo}</td>
                    <td>{r.customer}<span className="a-sub mono">{r.phone}</span></td>
                    <td>{r.district}</td>
                    <td><Chip status={r.statusNepal} /></td>
                    <td className="right mono">{npr(r.expectedNpr)}</td>
                    <td>
                      <div className="a-inline-form">
                        <input className="mono" inputMode="numeric"
                               placeholder={String(r.expectedNpr)}
                               value={draft[r.orderNo]?.amount ?? ''}
                               onChange={edit(r.orderNo, 'amount')} />
                        <input placeholder="Agent" style={{ width: 90 }}
                               value={draft[r.orderNo]?.agent ?? ''}
                               onChange={edit(r.orderNo, 'agent')} />
                        <button className="a-btn a-btn-ghost a-btn-sm"
                                disabled={busy === r.orderNo}
                                onClick={() => collect(r)}>Save</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </Table>
            </Panel>

            {settled.length > 0 && (
              <Panel label="Collected" flush>
                <Table cols={[
                  { key: 'no', label: 'Order' },
                  { key: 'cust', label: 'Customer' },
                  { key: 'agent', label: 'Collected by' },
                  { key: 'at', label: 'When' },
                  { key: 'due', label: 'Expected', align: 'right' },
                  { key: 'got', label: 'Collected', align: 'right' },
                  { key: 'var', label: 'Variance', align: 'right' },
                ]}>
                  {settled.map((r) => (
                    <tr key={r.orderNo} className={r.varianceNpr ? 'a-row-flag' : ''}>
                      <td className="mono">{r.orderNo}</td>
                      <td>{r.customer}</td>
                      <td>{r.collectedBy}</td>
                      <td className="mono a-dim">{when(r.collectedAt)}</td>
                      <td className="right mono a-dim">{npr(r.expectedNpr)}</td>
                      <td className="right mono">{npr(r.collectedNpr)}</td>
                      <td className={'right mono' + (r.varianceNpr ? ' a-bad' : '')}>
                        {r.varianceNpr ? npr(r.varianceNpr) : '—'}
                      </td>
                    </tr>
                  ))}
                </Table>
              </Panel>
            )}

            <p className="a-footnote">
              Recording collection marks the order delivered. Deposit
              reconciliation — cash leaving an agent and reaching the bank — is
              the next layer on this ledger.
            </p>
          </>
        )}
      </Loader>
    </>
  );
}
