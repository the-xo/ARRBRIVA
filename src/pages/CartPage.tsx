import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Minus, Plus, ShoppingCart, Tag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import { calculateOrderTotals, formatINR } from '../utils/commerce';
import SeoHead from '../components/SeoHead';

export const CART_COUPON_STORAGE_KEY = 'arrbriva_applied_coupon';

export default function CartPage() {
  const {
    cart,
    cartCount,
    settings,
    products,
    updateCartItem,
    removeFromCart,
    clearCart,
    showToast,
  } = useStore();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState(() => {
    try {
      return window.sessionStorage.getItem(CART_COUPON_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    description: string;
    discountAmount: number;
  } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  const deliveryBase = settings?.default_delivery_charge ?? 40;
  const freeThreshold = settings?.default_free_delivery_threshold ?? 500;
  const taxRate = settings?.tax_rate_percent ?? 0;

  const subtotal = cart.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const discount = appliedCoupon ? Math.min(subtotal, appliedCoupon.discountAmount) : 0;
  const netMerch = Math.max(0, subtotal - discount);
  const deliveryCharge = subtotal === 0 || (freeThreshold > 0 && netMerch >= freeThreshold) ? 0 : deliveryBase;
  const taxAmount = Math.round(((netMerch * taxRate) / 100) * 100) / 100;
  const totalPayable = Math.round((netMerch + deliveryCharge + taxAmount) * 100) / 100;

  // Compute stock issues
  const hasStockIssue = cart.some((item) => item.quantity > item.stock_qty || item.stock_qty <= 0);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim().toUpperCase();
    if (!code) return;
    setApplyingCoupon(true);
    setCouponError('');
    try {
      const res = await apiRequest<{
        valid: boolean;
        coupon: { code: string; description: string };
        discountAmount: number;
      }>('/api/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code,
          items: cart.map((c) => ({ variant_id: c.variant_id, quantity: c.quantity })),
        }),
      });
      setAppliedCoupon({
        code: res.coupon.code,
        description: res.coupon.description,
        discountAmount: res.discountAmount,
      });
      try {
        window.sessionStorage.setItem(CART_COUPON_STORAGE_KEY, res.coupon.code);
      } catch {
        // ignore
      }
      showToast(`Coupon ${res.coupon.code} applied`, 'success');
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(err instanceof Error ? err.message : 'Invalid coupon code');
      try {
        window.sessionStorage.removeItem(CART_COUPON_STORAGE_KEY);
      } catch {
        // ignore
      }
    } finally {
      setApplyingCoupon(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError('');
    try {
      window.sessionStorage.removeItem(CART_COUPON_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  // Fallback helper reference so tree-shaking doesn't complain
  void calculateOrderTotals;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <SeoHead title="Shopping Cart — ARRBRIVA" description="Review your ARRBRIVA shopping cart." />

      <div className="flex items-center justify-between gap-4 pb-6 border-b border-[#E5E7EB]">
        <div className="flex items-center gap-3">
          <Link to="/shop" aria-label="Back to shop" className="p-2 rounded-md hover:bg-[#EEF4EC] text-[#1B4332]">
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="font-display text-3xl font-semibold text-[#1F2937]">
              Your Cart <span className="text-lg font-normal text-[#6B7280] tabular-nums">({cartCount} items)</span>
            </h1>
          </div>
        </div>
        {cart.length > 0 && (
          <button
            type="button"
            onClick={clearCart}
            className="text-xs font-semibold text-[#B91C1C] hover:underline"
          >
            Clear Cart
          </button>
        )}
      </div>

      {cart.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E5E7EB] rounded-xl p-12 text-center">
          <ShoppingCart className="w-12 h-12 text-[#9CA3AF] mx-auto mb-3" />
          <h2 className="font-display text-2xl font-semibold text-[#1F2937]">Your cart is empty</h2>
          <p className="text-sm text-[#6B7280] mt-2 mb-6 max-w-md mx-auto">
            Looks like you haven't added any fresh herbs, exotic vegetables, or ready-to-eat salads yet.
          </p>
          <Link
            to="/shop"
            className="inline-block px-6 py-3 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
          >
            Continue Shopping
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8 items-start">
          {/* Cart Items */}
          <div className="bg-white border border-[#E5E7EB] rounded-xl divide-y divide-[#F3F4F6]">
            {cart.map((item) => {
              const prodObj = products.find((p) => p.id === item.product_id);
              const availableVariants = (item.variants || prodObj?.variants || []).filter(
                (v) => v.is_active
              );
              const lineTotal = item.unit_price * item.quantity;
              const stockWarning = item.quantity > item.stock_qty;

              return (
                <div key={item.variant_id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                  <Link to={`/product/${item.product_slug}`} className="shrink-0">
                    <img
                      src={item.main_image}
                      alt={item.product_name}
                      className="w-20 h-20 object-contain rounded-lg border border-[#E5E7EB] bg-white p-1"
                    />
                  </Link>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          to={`/product/${item.product_slug}`}
                          className="font-semibold text-base text-[#1F2937] hover:text-[#1B4332]"
                        >
                          {item.product_name}
                        </Link>
                        <p className="text-xs text-[#6B7280] mt-0.5">{item.category_name}</p>
                      </div>
                      <span className="text-base font-bold text-[#1F2937] tabular-nums">
                        {formatINR(lineTotal)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {availableVariants.length > 1 ? (
                        <div>
                          <label htmlFor={`pack-${item.variant_id}`} className="sr-only">
                            Pack size for {item.product_name}
                          </label>
                          <select
                            id={`pack-${item.variant_id}`}
                            value={item.variant_id}
                            onChange={(e) =>
                              updateCartItem(item.variant_id, item.quantity, Number(e.target.value))
                            }
                            className="px-2.5 py-1.5 rounded border border-[#D1D5DB] bg-[#FAF9F5] text-xs font-medium"
                          >
                            {availableVariants.map((v) => (
                              <option key={v.id} value={v.id}>
                                {v.pack_size} — {formatINR(v.price)}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <span className="text-xs text-[#4B5563] bg-[#FAF9F5] border border-[#E5E7EB] px-2.5 py-1 rounded">
                          {item.pack_size}
                        </span>
                      )}

                      <span className="text-xs text-[#6B7280] tabular-nums">
                        {formatINR(item.unit_price)} each
                      </span>

                      <div className="inline-flex items-center border border-[#D1D5DB] rounded ml-auto sm:ml-0">
                        <button
                          type="button"
                          aria-label={`Decrease quantity of ${item.product_name}`}
                          onClick={() => updateCartItem(item.variant_id, item.quantity - 1)}
                          className="p-1.5 text-[#374151] hover:bg-[#F3F4F6]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase quantity of ${item.product_name}`}
                          onClick={() => updateCartItem(item.variant_id, item.quantity + 1)}
                          className="p-1.5 text-[#374151] hover:bg-[#F3F4F6]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        aria-label={`Remove ${item.product_name}`}
                        onClick={() => removeFromCart(item.variant_id)}
                        className="p-1.5 text-[#9CA3AF] hover:text-[#DC2626] ml-auto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {stockWarning && (
                      <p className="mt-2 text-xs text-[#B91C1C] font-medium">
                        Only {item.stock_qty} available in stock. Please reduce quantity before checkout.
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Order Summary */}
          <aside className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-5 sticky top-24">
            <h2 className="font-display text-xl font-semibold text-[#1F2937]">Order Summary</h2>

            {/* Coupon Code */}
            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <label htmlFor="cart-coupon-input" className="block text-xs font-semibold text-[#374151]">
                Have a coupon code?
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Tag className="w-3.5 h-3.5 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="cart-coupon-input"
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="e.g. WELCOME10"
                    className="w-full pl-8 pr-3 py-2 rounded-md border border-[#D1D5DB] text-xs uppercase font-mono focus:outline-none focus:border-[#1B4332]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={applyingCoupon}
                  className="px-3.5 py-2 rounded-md bg-[#EEF4EC] hover:bg-[#D8E8D4] text-[#1B4332] text-xs font-semibold transition-colors whitespace-nowrap"
                >
                  {applyingCoupon ? 'Checking...' : 'Apply'}
                </button>
              </div>
              {couponError && <p className="text-xs text-[#B91C1C]">{couponError}</p>}
              {appliedCoupon && (
                <div className="flex items-center justify-between text-xs bg-[#EEF4EC] text-[#1B4332] px-3 py-2 rounded">
                  <span>
                    <strong>{appliedCoupon.code}</strong> applied (-{formatINR(discount)})
                  </span>
                  <button type="button" onClick={removeCoupon} aria-label="Remove coupon">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </form>

            <div className="space-y-2.5 pt-3 border-t border-[#F3F4F6] text-sm">
              <div className="flex justify-between text-[#4B5563]">
                <span>Subtotal</span>
                <span className="font-medium text-[#1F2937] tabular-nums">{formatINR(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-[#2D6A4F]">
                  <span>Discount</span>
                  <span className="font-medium tabular-nums">-{formatINR(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-[#4B5563]">
                <span>Estimated Delivery</span>
                <span className="font-medium text-[#1F2937] tabular-nums">
                  {deliveryCharge === 0 ? 'Free' : formatINR(deliveryCharge)}
                </span>
              </div>
              {taxRate > 0 && (
                <div className="flex justify-between text-[#4B5563]">
                  <span>Tax ({taxRate}%)</span>
                  <span className="font-medium text-[#1F2937] tabular-nums">{formatINR(taxAmount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-3 border-t border-[#E5E7EB] text-base font-bold text-[#1F2937]">
                <span>Total Payable</span>
                <span className="tabular-nums">{formatINR(totalPayable)}</span>
              </div>
              {freeThreshold > 0 && netMerch < freeThreshold && (
                <p className="text-xs text-[#6B7280]">
                  Add {formatINR(freeThreshold - netMerch)} more for free standard delivery.
                </p>
              )}
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={hasStockIssue}
                onClick={() => navigate('/checkout')}
                className="w-full py-3 px-4 rounded-md bg-[#1B4332] hover:bg-[#132E21] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link
                to="/shop"
                className="block w-full py-2.5 px-4 rounded-md border border-[#D1D5DB] text-center text-sm font-medium text-[#374151] hover:bg-[#FAF9F5]"
              >
                Continue Shopping
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
