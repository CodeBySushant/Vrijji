import { Routes, Route, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Header, Footer } from './components';
import Home from './pages/Home';
import Parts from './pages/Parts';
import Search from './pages/Search';
import Product from './pages/Product';
import { Cart, Checkout } from './pages/Checkout';
import { Order, Track } from './pages/Order';
import { HowItWorks, Shipping, Duties, About, NotFound } from './pages/Content';
import { Login, Signup } from './pages/Auth';
import AdminApp from './admin/AdminApp';

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  const { pathname } = useLocation();

  // The operations panel is effectively a second application that happens to
  // share the bundle. It renders none of the storefront chrome and is reachable
  // only by typing /admin — nothing on the customer-facing site links to it.
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    return (
      <Routes>
        <Route path="/admin/*" element={<AdminApp />} />
      </Routes>
    );
  }

  // Auth pages own the full viewport too.
  const bare = pathname === '/login' || pathname === '/signup';

  return (
    <>
      <ScrollTop />
      {!bare && <Header />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/parts" element={<Parts />} />
        <Route path="/search" element={<Search />} />
        <Route path="/p/:slug" element={<Product />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/order/:orderNo" element={<Order />} />
        <Route path="/track" element={<Track />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/shipping" element={<Shipping />} />
        <Route path="/duties" element={<Duties />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
      {!bare && <Footer />}
    </>
  );
}
