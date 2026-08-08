// The panel shell. Mounted at /admin/* from App.jsx with no storefront chrome
// and no link pointing at it from anywhere in the customer-facing site.

import { useCallback, useEffect, useState } from 'react';
import { Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import { adminApi } from './api';
import Dashboard from './pages/Dashboard';
import Orders from './pages/Orders';
import Procurement from './pages/Procurement';
import Hub from './pages/Hub';
import Shipments from './pages/Shipments';
import Cod from './pages/Cod';
import Settings from './pages/Settings';
import Serviceability from './pages/Serviceability';
import Gate from './Gate';
import './admin.css';

const NAV = [
  { group: 'Overview', items: [{ to: '/admin', label: 'Dashboard', end: true }] },
  {
    group: 'India leg',
    items: [
      { to: '/admin/orders', label: 'Order queue' },
      { to: '/admin/procurement', label: 'Procurement' },
      { to: '/admin/hub', label: 'Hub & weigh-in' },
    ],
  },
  {
    group: 'Nepal leg',
    items: [
      { to: '/admin/shipments', label: 'Consignments' },
      { to: '/admin/cod', label: 'Cash ledger' },
    ],
  },
  {
    group: 'Configuration',
    items: [
      { to: '/admin/settings', label: 'Pricing' },
      { to: '/admin/serviceability', label: 'Serviceability' },
    ],
  },
];

export default function AdminApp() {
  const [signedIn, setSignedIn] = useState(null); // null = still checking
  const [env, setEnv] = useState(null);
  const [railOpen, setRailOpen] = useState(false);
  const loc = useLocation();

  useEffect(() => {
    adminApi.session()
      .then((r) => setSignedIn(r.signedIn))
      .catch(() => setSignedIn(false));
  }, []);

  // Environment strip in the rail — which catalogue and which store are live.
  useEffect(() => {
    if (!signedIn) return;
    adminApi.stats().then((s) => setEnv({ storage: s.storage, catalog: s.catalog })).catch(() => {});
  }, [signedIn]);

  useEffect(() => { setRailOpen(false); }, [loc.pathname]);

  // Any 401 from a child page drops straight back to the gate.
  const expire = useCallback(() => setSignedIn(false), []);

  const signOut = async () => {
    await adminApi.signOut().catch(() => {});
    setSignedIn(false);
  };

  if (signedIn === null) {
    return <div className="a-boot mono">Checking session…</div>;
  }
  if (!signedIn) {
    return <Gate onSignedIn={() => setSignedIn(true)} />;
  }

  return (
    <div className="a-shell">
      <aside className={'a-rail' + (railOpen ? ' open' : '')}>
        <div className="a-rail-top">
          <span className="a-logo">vrijji<i>.</i></span>
          <span className="a-rail-tag">Operations</span>
        </div>

        <nav className="a-nav">
          {NAV.map((section) => (
            <div key={section.group} className="a-nav-group">
              <span className="a-nav-group-label">{section.group}</span>
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end}
                         className={({ isActive }) => 'a-nav-link' + (isActive ? ' on' : '')}>
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="a-rail-foot">
          {env && (
            <div className="a-env">
              <span><b>Store</b>{env.storage}</span>
              <span><b>Catalogue</b>{env.catalog}</span>
            </div>
          )}
          <button className="a-signout" onClick={signOut}>Sign out</button>
        </div>
      </aside>

      <button className="a-rail-toggle" onClick={() => setRailOpen((o) => !o)}
              aria-label="Menu">☰</button>

      <main className="a-main">
        <Routes>
          <Route index element={<Dashboard onExpire={expire} />} />
          <Route path="orders" element={<Orders onExpire={expire} />} />
          <Route path="orders/:orderNo" element={<Orders onExpire={expire} />} />
          <Route path="procurement" element={<Procurement onExpire={expire} />} />
          <Route path="hub" element={<Hub onExpire={expire} />} />
          <Route path="shipments" element={<Shipments onExpire={expire} />} />
          <Route path="cod" element={<Cod onExpire={expire} />} />
          <Route path="settings" element={<Settings onExpire={expire} />} />
          <Route path="serviceability" element={<Serviceability onExpire={expire} />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      </main>
    </div>
  );
}
