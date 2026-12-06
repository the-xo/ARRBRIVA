import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Search,
  Heart,
  User,
  ShoppingCart,
  Menu,
  X,
  Plus,
  Minus,
  Trash2,
  ArrowUp,
  Instagram,
  Youtube,
  Twitter,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { formatINR } from '../utils/commerce';

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  const {
    homepage,
    settings,
    products,
    user,
    cart,
    cartCount,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartItem,
    removeFromCart,
    wishlistIds,
    toasts,
    dismissToast,
    showToast,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterConsent, setNewsletterConsent] = useState(true);
  const [newsletterSubmitting, setNewsletterSubmitting] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setMobileMenuOpen(false);
    setSearchOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const searchMatches = searchTerm.trim()
    ? products
        .filter((p) => {
          const q = searchTerm.trim().toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.category_name.toLowerCase().includes(q) ||
            p.short_description.toLowerCase().includes(q)
          );
        })
        .slice(0, 6)
    : [];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim()) return;
    setSearchOpen(false);
    navigate(`/search?q=${encodeURIComponent(searchTerm.trim())}`);
  };

  const handleFooterNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newsletterSubmitting) return;
    setNewsletterSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail, consent: newsletterConsent }),
      });
      showToast(res.message, 'success');
      setNewsletterEmail('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Subscription failed', 'error');
    } finally {
      setNewsletterSubmitting(false);
    }
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 py-1 ${
      isActive
        ? 'text-[#1B4332] border-[#1B4332]'
        : 'text-[#374151] border-transparent hover:text-[#1B4332] hover:border-[#D8E8D4]'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F5] text-[#1F2937]">
      {/* SECTION 1: Announcement Bar */}
      {homepage?.announcement_bar.enabled && (
        <div className="bg-[#1B4332] text-white text-xs py-2 px-4 text-center">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 flex-wrap">
            <span>{homepage.announcement_bar.text}</span>
            {homepage.announcement_bar.link_text && (
              <Link
                to={homepage.announcement_bar.link_url || '/shop'}
                className="underline underline-offset-2 font-semibold hover:text-[#D8E8D4] whitespace-nowrap"
              >
                {homepage.announcement_bar.link_text}
              </Link>
            )}
          </div>
        </div>
      )}

      {/* SECTION 2: Sticky Navigation */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E5E7EB]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Left: Official ARRBRIVA Logo */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-md text-[#1F2937] hover:bg-[#EEF4EC]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/" className="flex items-center shrink-0" aria-label="ARRBRIVA Home">
              <img
                src="/assets/arrbriva-logo-transparent.png"
                alt="ARRBRIVA — Nature | Food | Spices | Fashion"
                className="h-10 sm:h-11 w-auto object-contain"
              />
            </Link>
          </div>

          {/* Center: Desktop Nav Links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Main navigation">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/shop" className={navLinkClass}>
              Shop
            </NavLink>
            <NavLink to="/category/fresh-herbs" className={navLinkClass}>
              Fresh Herbs
            </NavLink>
            <NavLink to="/category/exotic-vegetables" className={navLinkClass}>
              Exotic Vegetables
            </NavLink>
            <NavLink to="/category/ready-to-eat" className={navLinkClass}>
              Ready-to-Eat
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About Us
            </NavLink>
            <NavLink to="/contact" className={navLinkClass}>
              Contact
            </NavLink>
          </nav>

          {/* Right: Search, Wishlist, Account, Cart */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="p-2 rounded-full text-[#374151] hover:bg-[#EEF4EC] hover:text-[#1B4332] transition-colors"
            >
              <Search className="w-5 h-5" />
            </button>

            <Link
              to="/wishlist"
              aria-label={`Wishlist (${wishlistIds.length} items)`}
              className="relative p-2 rounded-full text-[#374151] hover:bg-[#EEF4EC] hover:text-[#1B4332] transition-colors"
            >
              <Heart className="w-5 h-5" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#2D6A4F] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              to={user ? (user.role === 'admin' ? '/admin' : '/account') : '/login'}
              aria-label={user ? 'My Account' : 'Sign In'}
              className="p-2 rounded-full text-[#374151] hover:bg-[#EEF4EC] hover:text-[#1B4332] transition-colors flex items-center gap-1.5"
            >
              <User className="w-5 h-5" />
              {user && (
                <span className="hidden xl:inline text-xs font-medium text-[#1B4332] max-w-[90px] truncate">
                  {user.full_name.split(' ')[0]}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Shopping Cart (${cartCount} items)`}
              className="relative p-2 rounded-full text-[#374151] hover:bg-[#EEF4EC] hover:text-[#1B4332] transition-colors"
              data-testid="header-cart-button"
            >
              <ShoppingCart className="w-5 h-5" />
              <span
                data-testid="header-cart-count"
                className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#1B4332] text-white text-[11px] font-semibold flex items-center justify-center tabular-nums"
              >
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Out Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl flex flex-col p-5 z-10 overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-[#E5E7EB]">
              <img
                src="/assets/arrbriva-logo-transparent.png"
                alt="ARRBRIVA"
                className="h-9 w-auto object-contain"
              />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-md text-[#4B5563] hover:bg-[#F3F4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="mt-4 flex flex-col gap-1" aria-label="Mobile navigation">
              {[
                { to: '/', label: 'Home' },
                { to: '/shop', label: 'Shop All Products' },
                { to: '/category/fresh-herbs', label: 'Fresh Herbs' },
                { to: '/category/exotic-vegetables', label: 'Exotic Vegetables' },
                { to: '/category/ready-to-eat', label: 'Ready-to-Eat Products' },
                { to: '/track-order', label: 'Track Order' },
                { to: '/about', label: 'About Us' },
                { to: '/contact', label: 'Contact Us' },
                { to: '/faqs', label: 'FAQs' },
              ].map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="px-3 py-2.5 rounded-md text-sm font-medium text-[#1F2937] hover:bg-[#EEF4EC] hover:text-[#1B4332]"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
            <div className="mt-auto pt-4 border-t border-[#E5E7EB] flex flex-col gap-2">
              <Link
                to={user ? '/account' : '/login'}
                className="w-full py-2.5 px-4 rounded-md bg-[#1B4332] text-white text-sm font-medium text-center"
              >
                {user ? 'My Account' : 'Sign In / Register'}
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Search Overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setSearchOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-2xl bg-white rounded-xl shadow-2xl border border-[#E5E7EB] p-5 z-10">
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <Search className="w-5 h-5 text-[#6B7280] shrink-0" />
              <label htmlFor="global-search-input" className="sr-only">
                Search for herbs, vegetables, salads
              </label>
              <input
                id="global-search-input"
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search for Basil, Broccoli, Microgreens, Salads..."
                className="flex-1 text-base outline-none bg-transparent text-[#1F2937]"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="Clear search"
                  className="p-1 text-[#6B7280] hover:text-[#1F2937]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-[#1B4332] text-white text-sm font-medium hover:bg-[#132E21]"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 text-[#6B7280] hover:text-[#1F2937]"
              >
                <X className="w-5 h-5" />
              </button>
            </form>

            {searchTerm.trim() && (
              <div className="mt-4 pt-3 border-t border-[#E5E7EB]">
                {searchMatches.length > 0 ? (
                  <ul className="divide-y divide-[#F3F4F6]">
                    {searchMatches.map((p) => (
                      <li key={p.id}>
                        <Link
                          to={`/product/${p.slug}`}
                          onClick={() => setSearchOpen(false)}
                          className="flex items-center justify-between py-2.5 px-2 rounded hover:bg-[#FAF9F5]"
                        >
                          <div className="flex items-center gap-3">
                            <img
                              src={p.main_image}
                              alt={p.name}
                              className="w-10 h-10 object-contain rounded border border-[#E5E7EB] bg-white"
                            />
                            <div>
                              <div className="text-sm font-medium text-[#1F2937]">{p.name}</div>
                              <div className="text-xs text-[#6B7280]">{p.category_name}</div>
                            </div>
                          </div>
                          <span className="text-sm font-semibold text-[#1B4332] tabular-nums">
                            {p.variants[0] ? formatINR(p.variants[0].price) : ''}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[#6B7280] py-4 text-center">
                    No products found for "{searchTerm}". Try searching for Basil, Coriander, Broccoli, or Salad.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* SECTION 12: Footer */}
      <footer className="bg-[#132E21] text-white mt-16 border-t border-[#1B4332]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
          <div className="lg:col-span-2 space-y-4">
            <div className="inline-block bg-[#FAF9F5] px-3 py-2 rounded-lg">
              <img
                src="/assets/arrbriva-logo-transparent.png"
                alt="ARRBRIVA"
                className="h-10 w-auto object-contain"
              />
            </div>
            <p className="text-sm text-[#D8E8D4] max-w-sm leading-relaxed">
              Fresh culinary herbs, exotic vegetables, and ready-to-eat salad boxes delivered with care across serviceable zones.
            </p>
            <div className="text-xs text-[#A7C4B5] space-y-1">
              <p>Email: {settings?.contact_email || 'Configure in Admin'}</p>
              <p>Phone: {settings?.contact_phone || 'Configure in Admin'}</p>
              <p>Address: {settings?.business_address || 'Configure in Admin'}</p>
              {settings?.gstin && <p>GSTIN: {settings.gstin}</p>}
            </div>
            <div className="flex items-center gap-3 pt-1">
              <a
                href={settings?.social_links?.instagram || 'https://instagram.com'}
                target="_blank"
                rel="noreferrer"
                aria-label="ARRBRIVA on Instagram"
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href={settings?.social_links?.youtube || 'https://youtube.com'}
                target="_blank"
                rel="noreferrer"
                aria-label="ARRBRIVA on YouTube"
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
              >
                <Youtube className="w-4 h-4" />
              </a>
              <a
                href={settings?.social_links?.twitter || 'https://x.com'}
                target="_blank"
                rel="noreferrer"
                aria-label="ARRBRIVA on X"
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
              >
                <Twitter className="w-4 h-4" />
              </a>
            </div>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Quick Links</h3>
            <ul className="space-y-2 text-sm text-[#D8E8D4]">
              <li><Link to="/" className="hover:text-white">Home</Link></li>
              <li><Link to="/shop" className="hover:text-white">Shop All</Link></li>
              <li><Link to="/about" className="hover:text-white">About Us</Link></li>
              <li><Link to="/contact" className="hover:text-white">Contact Us</Link></li>
              <li><Link to="/track-order" className="hover:text-white">Track Order</Link></li>
              <li><Link to="/admin" className="hover:text-white">Admin Portal</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Categories & Support</h3>
            <ul className="space-y-2 text-sm text-[#D8E8D4]">
              <li><Link to="/category/fresh-herbs" className="hover:text-white">Fresh Herbs</Link></li>
              <li><Link to="/category/exotic-vegetables" className="hover:text-white">Exotic Vegetables</Link></li>
              <li><Link to="/category/ready-to-eat" className="hover:text-white">Ready-to-Eat Products</Link></li>
              <li><Link to="/faqs" className="hover:text-white">FAQs</Link></li>
              <li><Link to="/shipping-policy" className="hover:text-white">Shipping Policy</Link></li>
              <li><Link to="/return-policy" className="hover:text-white">Return & Refund Policy</Link></li>
              <li><Link to="/privacy-policy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link to="/terms" className="hover:text-white">Terms & Conditions</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Newsletter</h3>
            <p className="text-xs text-[#D8E8D4] mb-3">
              {homepage?.newsletter.description || 'Receive fresh produce updates and offers.'}
            </p>
            <form onSubmit={handleFooterNewsletter} className="space-y-2">
              <label htmlFor="footer-newsletter-email" className="sr-only">Email address</label>
              <input
                id="footer-newsletter-email"
                type="email"
                required
                value={newsletterEmail}
                onChange={(e) => setNewsletterEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3 py-2 rounded bg-white/10 border border-white/20 text-sm text-white placeholder:text-white/60 focus:outline-none focus:border-[#D8E8D4]"
              />
              <label className="flex items-start gap-2 text-[11px] text-[#A7C4B5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsletterConsent}
                  onChange={(e) => setNewsletterConsent(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span>I consent to receive ARRBRIVA store updates.</span>
              </label>
              <button
                type="submit"
                disabled={newsletterSubmitting}
                className="w-full py-2 px-3 rounded bg-[#40916C] hover:bg-[#2D6A4F] text-white text-xs font-semibold transition-colors"
              >
                {newsletterSubmitting ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>

        <div className="border-t border-white/10 py-4 px-4 text-center text-xs text-[#A7C4B5]">
          © {new Date().getFullYear()} {settings?.store_name || 'ARRBRIVA'}. All rights reserved.
        </div>
      </footer>

      {/* Slide-Over Cart Drawer */}
      {cartDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setCartDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="relative w-full max-w-md bg-white h-full shadow-2xl flex flex-col z-10"
            aria-label="Shopping cart drawer"
          >
            <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-[#1F2937]">
                Your Cart ({cartCount})
              </h2>
              <button
                type="button"
                onClick={() => setCartDrawerOpen(false)}
                aria-label="Close cart drawer"
                className="p-2 rounded-md text-[#6B7280] hover:bg-[#F3F4F6]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <ShoppingCart className="w-12 h-12 text-[#9CA3AF] mb-3" />
                  <p className="text-base font-medium text-[#1F2937]">Your cart is empty</p>
                  <p className="text-sm text-[#6B7280] mt-1 mb-5">
                    Add fresh herbs, exotic vegetables, or ready-to-eat salads to begin.
                  </p>
                  <Link
                    to="/shop"
                    onClick={() => setCartDrawerOpen(false)}
                    className="px-5 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-medium hover:bg-[#132E21]"
                  >
                    Browse Products
                  </Link>
                </div>
              ) : (
                <ul className="divide-y divide-[#F3F4F6]">
                  {cart.map((item) => (
                    <li key={item.variant_id} className="py-4 flex gap-3">
                      <img
                        src={item.main_image}
                        alt={item.product_name}
                        className="w-16 h-16 object-contain rounded border border-[#E5E7EB] bg-white shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <Link
                          to={`/product/${item.product_slug}`}
                          onClick={() => setCartDrawerOpen(false)}
                          className="text-sm font-semibold text-[#1F2937] hover:text-[#1B4332] block truncate"
                        >
                          {item.product_name}
                        </Link>
                        <p className="text-xs text-[#6B7280] mt-0.5">
                          {item.pack_size} · {formatINR(item.unit_price)}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="inline-flex items-center border border-[#E5E7EB] rounded">
                            <button
                              type="button"
                              aria-label={`Decrease ${item.product_name} quantity`}
                              onClick={() => updateCartItem(item.variant_id, item.quantity - 1)}
                              className="p-1.5 text-[#4B5563] hover:bg-[#F3F4F6]"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2.5 text-xs font-medium tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={`Increase ${item.product_name} quantity`}
                              onClick={() => updateCartItem(item.variant_id, item.quantity + 1)}
                              className="p-1.5 text-[#4B5563] hover:bg-[#F3F4F6]"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-[#1F2937] tabular-nums">
                              {formatINR(item.unit_price * item.quantity)}
                            </span>
                            <button
                              type="button"
                              aria-label={`Remove ${item.product_name}`}
                              onClick={() => removeFromCart(item.variant_id)}
                              className="text-[#9CA3AF] hover:text-[#DC2626]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cart.length > 0 && (
              <div className="p-5 border-t border-[#E5E7EB] bg-[#FAF9F5] space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#4B5563]">Subtotal</span>
                  <span className="text-lg font-bold text-[#1F2937] tabular-nums">
                    {formatINR(cartSubtotal)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/cart"
                    onClick={() => setCartDrawerOpen(false)}
                    className="py-2.5 px-4 rounded-md border border-[#1B4332] text-[#1B4332] text-sm font-semibold text-center hover:bg-[#EEF4EC]"
                  >
                    View Cart
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setCartDrawerOpen(false)}
                    className="py-2.5 px-4 rounded-md bg-[#1B4332] text-white text-sm font-semibold text-center hover:bg-[#132E21]"
                  >
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-lg shadow-lg border text-sm font-medium ${
              t.type === 'error'
                ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
                : t.type === 'info'
                ? 'bg-white text-[#1F2937] border-[#E5E7EB]'
                : 'bg-[#1B4332] text-white border-[#132E21]'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : t.type === 'info' ? (
              <Info className="w-4 h-4 shrink-0 text-[#1B4332]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#D8E8D4]" />
            )}
            <span className="flex-1">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>

      {/* Scroll-to-Top Button */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll to top"
          className="fixed bottom-5 left-5 z-40 w-10 h-10 rounded-full bg-white border border-[#E5E7EB] shadow-md flex items-center justify-center text-[#1B4332] hover:bg-[#EEF4EC] transition-colors"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
