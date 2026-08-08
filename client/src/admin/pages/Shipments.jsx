import { useCallback, useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Head, Table, Panel, Chip, Loader, useToast, kg, npr, when, label } from '../ui';

export default function Shipments({ onExpire }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState('');
  const [picked, setPicked] = useState([]);
  const [mode, setMode] = useState('ROAD');
  const [busy, setBusy] = useState(false);
  const [toast, showToast] = useToast();

  const load = useCallback(() => {
    adminApi.shipments()
      .then((d) => { setData(d); setPicked([]); })
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [onExpire]);

  useEffect(load, [load]);

  const toggle = (no) =>
    setPicked((p) => (p.includes(no) ? p.filter((x) => x !== no) : [...p, no]));

  const guard = (e) => (e.unauthorised ? onExpire() : showToast(e.message, 'bad'));

  const create = async () => {
    setBusy(true);
    try {
      const c = await adminApi.createConsignment(mode, picked);
      showToast(`${c.ref} created with ${picked.length} orders`);
      load();
    } catch (e) { guard(e); } finally { setBusy(false); }
  };

  const dispatch = async (ref) => {
    setBusy(true);
    try {
      await adminApi.dispatch(ref);
      showToast(ref + ' handed to the freight partner');
      load();
    } catch (e) { guard(e); } finally { setBusy(false); }
  };

  // Freight is charged on the consolidated weight, so the selection total is
  // the number that actually matters when picking what travels together.
  const pickedKg = data
    ? data.readyToPack
        .filter((o) => picked.includes(o.orderNo))
        .reduce((n, o) => n + (o.weighIn?.actualKg ?? o.estimatedKg), 0)
    : 0;

  return (
    <>
      {toast}
      <Head label="Nepal leg" title="Consignments" />

      <Loader loading={!data && !err} error={err}>
        {data && (
          <>
            <Panel
              label="Ready to pack"
              actions={picked.length > 0 && (
                <div className="a-panel-actions">
                  <span className="mono a-dim">
                    {picked.length} selected · {kg(pickedKg)}
                  </span>
                  <select className="a-select a-select-sm" value={mode}
                          onChange={(e) => setMode(e.target.value)}>
                    <option value="AIR">Air cargo</option>
                    <option value="COURIER">Express courier</option>
                    <option value="ROAD">Road transport</option>
                  </select>
                  <button className="a-btn a-btn-primary a-btn-sm" onClick={create} disabled={busy}>
                    Create consignment
                  </button>
                </div>
              )}
              flush
            >
              <Table
                cols={[
                  { key: 'sel', label: '', width: '44px' },
                  { key: 'no', label: 'Order' },
                  { key: 'dest', label: 'Destination' },
                  { key: 'mode', label: 'Customer chose' },
                  { key: 'w', label: 'Weight', align: 'right' },
                  { key: 'val', label: 'Value', align: 'right' },
                ]}
                empty={data.readyToPack.length === 0
                  ? 'Nothing at the hub waiting to be packed.'
                  : null}
              >
                {data.readyToPack.map((o) => (
                  <tr key={o.orderNo} className={picked.includes(o.orderNo) ? 'a-row-on' : ''}>
                    <td>
                      <input type="checkbox" checked={picked.includes(o.orderNo)}
                             onChange={() => toggle(o.orderNo)}
                             aria-label={'Select ' + o.orderNo} />
                    </td>
                    <td className="mono">{o.orderNo}</td>
                    <td>{o.address?.district}<span className="a-sub">{o.address?.municipality}</span></td>
                    <td className="mono a-dim">{label(o.logisticsMode)}</td>
                    <td className="right mono">{kg(o.weighIn?.actualKg ?? o.estimatedKg)}</td>
                    <td className="right mono">{npr(o.quote.total)}</td>
                  </tr>
                ))}
              </Table>
            </Panel>

            {data.consignments.map((c) => (
              <Panel
                key={c.ref}
                label={`${c.ref} · ${label(c.mode)}`}
                actions={
                  <div className="a-panel-actions">
                    <span className="mono a-dim">
                      {c.orders.length} orders · {kg(c.chargeableKg)} · {npr(c.totalNpr)}
                    </span>
                    {c.dispatchedAt ? (
                      <span className="mono a-dim">dispatched {when(c.dispatchedAt)}</span>
                    ) : (
                      <button className="a-btn a-btn-ghost a-btn-sm" disabled={busy}
                              onClick={() => dispatch(c.ref)}>Mark dispatched</button>
                    )}
                  </div>
                }
                flush
              >
                <Table cols={[
                  { key: 'no', label: 'Order' },
                  { key: 'cust', label: 'Customer' },
                  { key: 'dest', label: 'District' },
                  { key: 'st', label: 'Nepal status' },
                  { key: 'cod', label: 'COD due', align: 'right' },
                ]}>
                  {c.orders.map((o) => (
                    <tr key={o.orderNo}>
                      <td className="mono">{o.orderNo}</td>
                      <td>{o.address?.fullName}</td>
                      <td>{o.address?.district}</td>
                      <td><Chip status={o.statusNepal} /></td>
                      <td className="right mono">{npr(o.codDueNpr)}</td>
                    </tr>
                  ))}
                </Table>
              </Panel>
            ))}

            <p className="a-footnote">
              One consignment is one border crossing. Commercial invoice, packing
              list and HS manifest generation hang off this screen once the import
              model is settled.
            </p>
          </>
        )}
      </Loader>
    </>
  );
}
