import { useEffect, useState } from 'react';
import { adminApi } from '../api';
import { Head, Table, Panel, Loader } from '../ui';

export default function Serviceability({ onExpire }) {
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    adminApi.geo()
      .then((r) => setRows(r.rows))
      .catch((e) => (e.unauthorised ? onExpire() : setErr(e.message)));
  }, [onExpire]);

  const byProvince = (rows || []).reduce((acc, r) => {
    (acc[r.province] = acc[r.province] || []).push(r);
    return acc;
  }, {});

  return (
    <>
      <Head label="Configuration" title="Serviceability" />

      <div className="a-banner">
        <strong>Read-only for now.</strong> Every seeded district is treated as
        serviceable. Per-district toggles and surcharges need the
        <code> GeoNepal </code> table wired to checkout validation.
      </div>

      <Loader loading={!rows && !err} error={err}>
        {rows && Object.entries(byProvince).map(([province, list]) => (
          <Panel key={province} label={province} flush>
            <Table cols={[
              { key: 'd', label: 'District' },
              { key: 'm', label: 'Local units seeded', align: 'right' },
              { key: 's', label: 'Status' },
              { key: 'sur', label: 'Surcharge', align: 'right' },
            ]}>
              {list.map((r) => (
                <tr key={r.district}>
                  <td>{r.district}</td>
                  <td className="right mono">{r.municipalities}</td>
                  <td><span className="a-chip a-chip-good">serviceable</span></td>
                  <td className="right mono a-dim">—</td>
                </tr>
              ))}
            </Table>
          </Panel>
        ))}
      </Loader>

      <p className="a-footnote">
        The seed covers the launch corridors only. The full 753 local units load
        before launch.
      </p>
    </>
  );
}
