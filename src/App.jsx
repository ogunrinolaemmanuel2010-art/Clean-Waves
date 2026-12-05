import { useState } from 'react';
import { HashRouter, Routes, Route, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Home } from './components/Home';
import ProductGrid from './components/ProductGrid';
import AuthModal from './components/AuthModal';
import CartDrawer from './components/CartDrawer';
import AdminPage from './pages/AdminPage';
import './App.css';
import { Footer } from './components/Footer';
import CheckoutPage from './pages/CheckoutPage';
import ProductDetailPage from './pages/ProductDetailPage';

function AppContent() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  const [cart, setCart] = useState([]);
  const [bagOpen, setBagOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");

  const totalBagCount = cart.reduce(
    (sum, item) => sum + (Number(item.quantity) || 1),
    0
  );

  function addToCart(product, size) {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          (item.id && product.id && item.id === product.id && item.size === size) ||
          (item.name === product.name && item.size === size)
      );

      if (existingIndex > -1) {
        return prev.map((item, idx) =>
          idx === existingIndex
            ? { ...item, quantity: (Number(item.quantity) || 1) + 1 }
            : item
        );
      }

      return [...prev, { ...product, size, quantity: 1 }];
    });
  }

  function updateCartQty(indexToUpdate, nextQty) {
    setCart((prev) => {
      if (nextQty <= 0) {
        return prev.filter((_, idx) => idx !== indexToUpdate);
      }
      return prev.map((item, idx) =>
        idx === indexToUpdate ? { ...item, quantity: nextQty } : item
      );
    });
  }

  function removeFromCart(indexToRemove) {
    setCart((prev) => prev.filter((_, idx) => idx !== indexToRemove));
  }

  function clearCart() {
    setCart([]);
  }

  function handleRequireAuth(callbackAfterAuth) {
    setPendingAction(() => callbackAfterAuth || null);
    setAuthOpen(true);
  }

  function handleAuthSuccess() {
    if (pendingAction) {
      pendingAction();
      setPendingAction(null);
    }
  }

  return (
    <>
      {!isAdminRoute && (
        <Navbar
          bagCount={totalBagCount}
          onOpenBag={() => setBagOpen(true)}
          onSearch={setSearchQuery}
          onOpenAuth={() => setAuthOpen(true)}
        />
      )}

      <Routes>
        <Route
          path="/"
          element={
            <main>
              <Home />
              <section id="collections" />
              <ProductGrid
  onAddToCart={addToCart}
  onRequireAuth={handleRequireAuth}
  searchQuery={searchQuery}
  onClearSearch={() => setSearchQuery("")}
/>
            </main>
          }
        />
        <Route
          path="/product/:id"
          element={
            <ProductDetailPage
              onAddToCart={addToCart}
              onRequireAuth={handleRequireAuth}
              onOpenBag={() => setBagOpen(true)}
            />
          }
        />
        <Route
          path="/checkout"
          element={<CheckoutPage cart={cart} onClearCart={clearCart} />}
        />
        <Route
          path="/admin"
          element={<AdminPage />}
        />
      </Routes>

      {!isAdminRoute && (
        <>
          <CartDrawer
            isOpen={bagOpen}
            onClose={() => setBagOpen(false)}
            items={cart}
            onUpdateQty={updateCartQty}
            onRemoveItem={removeFromCart}
            onClearCart={clearCart}
          />

          <AuthModal
            isOpen={authOpen}
            onClose={() => setAuthOpen(false)}
            onSuccess={handleAuthSuccess}
          />
          <Footer />
        </>
      )}
    </>
  );
}

function App() {
  return (
    <AuthProvider>
      <HashRouter basename='/Clean-Waves'>
        <AppContent />
      </HashRouter>
    </AuthProvider>
  );
}

export default App;