import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { adminApi } from '../api';
import {
  Head, Table, Chip, Drawer, Field, Panel, Loader, useToast,
  npr, inr, kg, age, when, label,
} from '../ui';

const INDIA = ['PLACED', 'PROCURING', 'SUPPLIER_SHIPPED', 'AT_HUB', 'CANCELLED'];
const NEPAL = ['PENDING', 'EXPORT_READY', 'IN_TRANSIT', 'CUSTOMS', 'OUT_FOR_DELIVERY',
  'DELIVERED', 'REFUSED', 'FAILED'];

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'india', label: 'In India' },
  { key: 'nepal', label: 'In Nepal' },
  { key: 'stalled', label: 'Stalled' },
];

export default function Orders({ onExpire }) {
  const { orderNo } = useParams();
  const nav = useNavigate();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [leg, setLeg] = useState('');
  const [mode, setMode] = useState('');
  const [toast, showToast] = useToast();

  const load = useCallback(() => {
    adminApi.orders({ q, leg, mode })
      .then((r) => setRows(r.rows))
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [q, leg, mode, onExpire]);

  // Debounced so typing in the search box does not fire a request per keystroke.
  useEffect(() => {
    const id = setTimeout(load, q ? 250 : 0);
    return () => clearTimeout(id);
  }, [load, q]);

  // Usually the order is already in the loaded page. On a deep link or after a
  // filter change it may not be, so fetch it directly.
  const [fetched, setFetched] = useState(null);
  useEffect(() => {
    if (!orderNo) return setFetched(null);
    if (rows?.some((r) => r.orderNo === orderNo)) return;
    adminApi.order(orderNo)
      .then(setFetched)
      .catch((e) => (e.unauthorised ? onExpire() : setFetched(null)));
  }, [orderNo, rows, onExpire]);

  const open = rows?.find((r) => r.orderNo === orderNo) || fetched;

  return (
    <>
      {toast}
      <Head label="India leg" title="Order queue">
        <span className="a-count mono">{rows?.length ?? '—'} shown</span>
      </Head>

      <div className="a-filters">
        <input className="a-search" value={q} onChange={(e) => setQ(e.target.value)}
               placeholder="Order number, name, phone or district" />
        <div className="a-segment">
          {FILTERS.map((f) => (
            <button key={f.key} className={leg === f.key ? 'on' : ''}
                    onClick={() => setLeg(f.key)}>{f.label}</button>
          ))}
        </div>
        <select className="a-select" value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="">Every mode</option>
          <option value="AIR">Air cargo</option>
          <option value="COURIER">Express courier</option>
          <option value="ROAD">Road transport</option>
        </select>
      </div>

      <Loader loading={rows === null && !err} error={err}>
        <Table
          cols={[
            { key: 'no', label: 'Order' },
            { key: 'cust', label: 'Customer' },
            { key: 'dest', label: 'Destination' },
            { key: 'mode', label: 'Mode' },
            { key: 'india', label: 'India' },
            { key: 'nepal', label: 'Nepal' },
            { key: 'age', label: 'Age', align: 'right' },
            { key: 'val', label: 'COD due', align: 'right' },
          ]}
          empty={rows && rows.length === 0 ? 'Nothing matches those filters.' : null}
        >
          {(rows || []).map((o) => (
            <tr key={o.orderNo} onClick={() => nav('/admin/orders/' + o.orderNo)}
                className={'a-row-click' + (o.stalled ? ' a-row-flag' : '')}>
              <td className="mono">
                {o.orderNo}
                {o.isDemo && <span className="a-demo-tag">demo</span>}
              </td>
              <td>
                {o.address?.fullName}
                <span className="a-sub mono">{o.address?.phone}</span>
              </td>
              <td>
                {o.address?.district}
                <span className="a-sub">{o.address?.municipality} — {o.address?.ward}</span>
              </td>
              <td className="mono a-dim">{label(o.logisticsMode)}</td>
              <td><Chip status={o.statusIndia} /></td>
              <td><Chip status={o.statusNepal} /></td>
              <td className="right mono">{age(o.ageHours)}</td>
              <td className="right mono">{npr(o.codDueNpr)}</td>
            </tr>
          ))}
        </Table>
      </Loader>

      <Detail order={open} onClose={() => nav('/admin/orders')} onChanged={load}
              onExpire={onExpire} toast={showToast} />
    </>
  );
}

/* ------------------------------------------------------------------ detail */

function Detail({ order, onClose, onChanged, onExpire, toast }) {
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [live, setLive] = useState(order);

  useEffect(() => { setLive(order); setNote(''); }, [order]);

  if (!live) return null;

  const guard = (e) => (e.unauthorised ? onExpire() : toast(e.message, 'bad'));

  const move = async (patch) => {
    setBusy(true);
    try {
      setLive(await adminApi.setStatus(live.orderNo, patch));
      onChanged();
      toast('Status updated');
    } catch (e) { guard(e); } finally { setBusy(false); }
  };

  const saveNote = async () => {
    if (!note.trim()) return;
    setBusy(true);
    try {
      const r = await adminApi.addNote(live.orderNo, note.trim());
      setLive({ ...live, notes: r.notes });
      setNote('');
    } catch (e) { guard(e); } finally { setBusy(false); }
  };

  const a = live.address || {};

  return (
    <Drawer open onClose={onClose} title={live.orderNo}
            sub={`placed ${when(live.placedAt)} · ${label(live.logisticsMode)}`}>
      <Panel label="Move the order">
        <div className="a-cols-2">
          <Field label="India leg">
            <select value={live.statusIndia} disabled={busy}
                    onChange={(e) => move({ statusIndia: e.target.value })}>
              {INDIA.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </Field>
          <Field label="Nepal leg">
            <select value={live.statusNepal} disabled={busy}
                    onChange={(e) => move({ statusNepal: e.target.value })}>
              {NEPAL.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </select>
          </Field>
        </div>
        {live.consignmentRef && (
          <p className="a-note mono">On consignment {live.consignmentRef}</p>
        )}
      </Panel>

      <Panel label="Deliver to">
        <p className="a-address">
          <strong>{a.fullName}</strong><br />
          {a.tole}<br />
          {a.municipality} — ward {a.ward}<br />
          {a.district}, {a.province}<br />
          <span className="mono a-dim">{a.phone}{a.altPhone ? ` · ${a.altPhone}` : ''}</span>
        </p>
        {a.instructions && <p className="a-note">“{a.instructions}”</p>}
      </Panel>

      <Panel label="Items">
        <Table cols={[
          { key: 'p', label: 'Part' },
          { key: 'q', label: 'Qty', align: 'right' },
          { key: 'c', label: 'Cost', align: 'right' },
          { key: 'l', label: 'Landed', align: 'right' },
        ]}>
          {live.items.map((i) => (
            <tr key={i.slug}>
              <td>{i.name}<span className="a-sub">{i.brand} · {i.hsCategory || 'no HS'}</span></td>
              <td className="right mono">{i.qty}</td>
              <td className="right mono a-dim">{inr(i.unitPriceInr * i.qty)}</td>
              <td className="right mono">{npr(i.unitLandedNpr * i.qty)}</td>
            </tr>
          ))}
        </Table>
      </Panel>

      <Panel label="Weight">
        <div className="a-kv">
          <span>Estimated</span><span className="mono">{kg(live.estimatedKg)}</span>
          <span>Weighed at hub</span><span className="mono">{kg(live.weighIn?.actualKg)}</span>
          <span>Variance</span>
          <span className={'mono' + (Math.abs(live.weightVariancePct || 0) > 20 ? ' a-bad' : '')}>
            {live.weightVariancePct == null ? '—' : live.weightVariancePct + '%'}
          </span>
        </div>
      </Panel>

      <Panel label="What the customer saw">
        <div className="a-receipt">
          {live.quote.breakdown.map((r) => (
            <div key={r.key} className={'a-receipt-row' + (r.always || r.enabled ? '' : ' off')}>
              <span>{r.label}</span>
              <span className="mono">
                {r.always || r.enabled ? npr(r.npr) : 'not applied'}
              </span>
            </div>
          ))}
          <div className="a-receipt-total">
            <span>Total</span><span className="mono">{npr(live.quote.total)}</span>
          </div>
        </div>
        <div className="a-kv" style={{ marginTop: 16 }}>
          <span>Advance paid</span><span className="mono">{npr(live.advanceNpr)}</span>
          <span>Cash due on delivery</span><span className="mono">{npr(live.codDueNpr)}</span>
          {live.collection && (
            <>
              <span>Cash collected</span>
              <span className="mono">
                {npr(live.collection.collectedNpr)} · {live.collection.collectedBy}
              </span>
            </>
          )}
        </div>
      </Panel>

      <Panel label="Internal notes">
        {live.notes?.length > 0 && (
          <ul className="a-notes">
            {live.notes.map((n, idx) => (
              <li key={idx}>
                <span className="mono a-dim">{when(n.at)}</span>
                {n.body}
              </li>
            ))}
          </ul>
        )}
        <div className="a-note-form">
          <textarea value={note} rows={2} onChange={(e) => setNote(e.target.value)}
                    placeholder="Called the customer, confirmed the ward number…" />
          <button className="a-btn a-btn-ghost" onClick={saveNote} disabled={busy || !note.trim()}>
            Add note
          </button>
        </div>
      </Panel>
    </Drawer>
  );
}
