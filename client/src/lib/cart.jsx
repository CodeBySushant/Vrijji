import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const CartCtx = createContext(null);
const KEY = 'vrijji.cart.v1';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem(KEY)) || []; } catch { return []; }
  });

  useEffect(() => {
    try { sessionStorage.setItem(KEY, JSON.stringify(items)); } catch {}
  }, [items]);

  const value = useMemo(() => ({
    items,
    count: items.reduce((n, i) => n + i.qty, 0),
    add(part, qty = 1) {
      setItems((prev) => {
        const hit = prev.find((i) => i.slug === part.slug);
        if (hit) return prev.map((i) => (i.slug === part.slug ? { ...i, qty: i.qty + qty } : i));
        return [...prev, {
          slug: part.slug, name: part.name, brand: part.brand,
          category: part.category, priceNpr: part.priceNpr, qty,
        }];
      });
    },
    setQty(slug, qty) {
      setItems((prev) =>
        qty <= 0 ? prev.filter((i) => i.slug !== slug)
                 : prev.map((i) => (i.slug === slug ? { ...i, qty } : i)));
    },
    remove(slug) { setItems((prev) => prev.filter((i) => i.slug !== slug)); },
    clear() { setItems([]); },
  }), [items]);

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>;
}

export const useCart = () => useContext(CartCtx);
