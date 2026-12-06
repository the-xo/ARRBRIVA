import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import StoreLayout from './components/StoreLayout';
import HomePage from './pages/HomePage';
import ShopPage from './pages/ShopPage';
import ProductDetailPage from './pages/ProductDetailPage';
import WishlistPage from './pages/WishlistPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import OrderConfirmationPage from './pages/OrderConfirmationPage';
import OrderTrackingPage from './pages/OrderTrackingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import AccountPage from './pages/AccountPage';
import { AboutPage, ContactPage, FaqsPage, PolicyPage } from './pages/InfoPages';
import AdminApp from './pages/admin/AdminApp';

export default function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <Routes>
          {/* Separate Administrator Portal */}
          <Route path="/admin/*" element={<AdminApp />} />

          {/* Customer-Facing Storefront */}
          <Route
            path="/*"
            element={
              <StoreLayout>
                <Routes>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/shop" element={<ShopPage mode="shop" />} />
                  <Route path="/category/:categorySlug" element={<ShopPage mode="category" />} />
                  <Route path="/search" element={<ShopPage mode="search" />} />
                  <Route path="/product/:slug" element={<ProductDetailPage />} />
                  <Route path="/wishlist" element={<WishlistPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
                  <Route path="/track-order" element={<OrderTrackingPage />} />

                  <Route path="/login" element={<LoginPage />} />
                  <Route path="/register" element={<RegisterPage />} />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />

                  <Route path="/account" element={<AccountPage section="overview" />} />
                  <Route path="/account/orders" element={<AccountPage section="orders" />} />
                  <Route path="/account/orders/:orderNumber" element={<AccountPage section="order-detail" />} />
                  <Route path="/account/addresses" element={<AccountPage section="addresses" />} />
                  <Route path="/account/profile" element={<AccountPage section="profile" />} />

                  <Route path="/about" element={<AboutPage />} />
                  <Route path="/contact" element={<ContactPage />} />
                  <Route path="/faqs" element={<FaqsPage />} />
                  <Route path="/shipping-policy" element={<PolicyPage type="shipping" />} />
                  <Route path="/return-policy" element={<PolicyPage type="returns" />} />
                  <Route path="/privacy-policy" element={<PolicyPage type="privacy" />} />
                  <Route path="/terms" element={<PolicyPage type="terms" />} />

                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </StoreLayout>
            }
          />
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  );
}
