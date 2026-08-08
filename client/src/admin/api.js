// Admin API client. Separate from the storefront's `api` because every call
// here rides the vrijji_admin cookie and a 401 means "show the passcode gate",
// not "show an error".

const BASE = '/api/admin';

class Unauthorised extends Error {
  constructor() { super('Not signed in'); this.unauthorised = true; }
}

async function req(path, opts = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    ...opts,
  });
  if (res.status === 401 || res.status === 403) throw new Unauthorised();
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

const post = (path, body) => req(path, { method: 'POST', body: JSON.stringify(body || {}) });
const patch = (path, body) => req(path, { method: 'PATCH', body: JSON.stringify(body || {}) });

export const adminApi = {
  Unauthorised,

  /* session */
  session: () => req('/session'),
  signIn: (key) => post('/session', { key }),
  signOut: () => post('/logout'),

  /* dashboard */
  stats: () => req('/stats'),

  /* orders */
  orders: (q = {}) => req('/orders?' + new URLSearchParams(
    Object.fromEntries(Object.entries(q).filter(([, v]) => v))
  )),
  order: (no) => req('/orders/' + no),
  setStatus: (no, body) => patch('/orders/' + no + '/status', body),
  addNote: (no, body) => post('/orders/' + no + '/notes', { body }),

  /* procurement */
  procurement: () => req('/procurement'),
  markProcuring: (orderNos) => post('/procurement/mark', { orderNos }),

  /* hub */
  hub: () => req('/hub'),
  weigh: (no, payload) => post('/hub/' + no + '/weigh', payload),

  /* shipments */
  shipments: () => req('/shipments'),
  createConsignment: (mode, orderNos) => post('/shipments', { mode, orderNos }),
  dispatch: (ref) => post('/shipments/' + ref + '/dispatch'),

  /* cash */
  cod: () => req('/cod'),
  collect: (no, payload) => post('/cod/' + no + '/collect', payload),

  /* settings */
  settings: () => req('/settings'),
  saveSettings: (payload) => patch('/settings', payload),
  resetSettings: () => post('/settings/reset'),

  /* serviceability */
  geo: () => req('/geo'),
};
