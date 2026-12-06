import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Check,
  MapPin,
  Plus,
  Truck,
  CreditCard,
  ShieldCheck,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import type { DeliveryZone, Order, PaymentMethod, UserAddress } from '../types';
import { formatINR, validateIndianMobile, validatePinCode } from '../utils/commerce';
import { CART_COUPON_STORAGE_KEY } from './CartPage';
import SeoHead from '../components/SeoHead';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: Record<string, unknown>) => void) => void;
    };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

const STEPS = [
  { num: 1, label: 'Cart' },
  { num: 2, label: 'Address' },
  { num: 3, label: 'Delivery' },
  { num: 4, label: 'Payment' },
  { num: 5, label: 'Confirm' },
];

export default function CheckoutPage() {
  const { user, cart, paymentGateway, refreshCart, showToast } = useStore();
  const navigate = useNavigate();

  const [step, setStep] = useState(1);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [showNewAddressForm, setShowNewAddressForm] = useState(false);

  // New Address Form fields
  const [addrLabel, setAddrLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [addrName, setAddrName] = useState(user?.full_name || '');
  const [addrMobile, setAddrMobile] = useState(user?.mobile || '');
  const [addrHouse, setAddrHouse] = useState('');
  const [addrBuilding, setAddrBuilding] = useState('');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrArea, setAddrArea] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrState, setAddrState] = useState('');
  const [addrPin, setAddrPin] = useState('');
  const [addrInstr, setAddrInstr] = useState('');
  const [savingAddr, setSavingAddr] = useState(false);

  const [zone, setZone] = useState<DeliveryZone | null>(null);
  const [zoneError, setZoneError] = useState('');
  const [selectedDeliveryOptionId, setSelectedDeliveryOptionId] = useState<string>('standard');
  const [couponCode, setCouponCode] = useState(() => {
    try {
      return window.sessionStorage.getItem(CART_COUPON_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    paymentGateway.razorpayConfigured ? 'razorpay' : 'cod'
  );
  const [codAvailable, setCodAvailable] = useState(true);
  const [previewTotals, setPreviewTotals] = useState<{
    subtotal: number;
    discountAmount: number;
    deliveryCharge: number;
    taxAmount: number;
    grandTotal: number;
  } | null>(null);
  const [previewError, setPreviewError] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [idempotencyKey] = useState(() => `ord_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);

  useEffect(() => {
    if (!paymentGateway.razorpayConfigured && codAvailable && paymentMethod === 'razorpay') {
      setPaymentMethod('cod');
    }
  }, [paymentGateway.razorpayConfigured, codAvailable, paymentMethod]);

  useEffect(() => {
    if (!user) return;
    setAddrName((prev) => prev || user.full_name);
    setAddrMobile((prev) => prev || user.mobile);
    (async () => {
      try {
        const res = await apiRequest<{ addresses: UserAddress[] }>('/api/addresses');
        setAddresses(res.addresses);
        if (res.addresses.length > 0) {
          const def = res.addresses.find((a) => a.is_default) ?? res.addresses[0];
          setSelectedAddressId(def.id);
        } else {
          setShowNewAddressForm(true);
        }
      } catch {
        // ignore
      }
    })();
  }, [user]);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? null;

  const refreshServerPreview = useCallback(
    async (pin?: string, deliveryOptId?: string, coupon?: string) => {
      if (!user || cart.length === 0) return;
      setPreviewError('');
      try {
        const data = await apiRequest<{
          zone: DeliveryZone | null;
          selectedOption?: { id: string };
          totals: {
            subtotal: number;
            discountAmount: number;
            deliveryCharge: number;
            taxAmount: number;
            grandTotal: number;
          };
          codAvailable: boolean;
        }>('/api/checkout/preview', {
          method: 'POST',
          body: JSON.stringify({
            items: cart.map((c) => ({ variant_id: c.variant_id, quantity: c.quantity })),
            pin_code: pin,
            delivery_option_id: deliveryOptId,
            coupon_code: coupon || undefined,
          }),
        });
        setZone(data.zone);
        setZoneError('');
        setPreviewTotals(data.totals);
        setCodAvailable(data.codAvailable);
        if (data.selectedOption?.id) {
          setSelectedDeliveryOptionId(data.selectedOption.id);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to validate checkout details';
        setPreviewError(msg);
        if (pin) setZoneError(msg);
      }
    },
    [user, cart]
  );

  useEffect(() => {
    if (user && cart.length > 0) {
      refreshServerPreview(selectedAddress?.pin_code, selectedDeliveryOptionId, couponCode);
    }
  }, [user, cart, selectedAddress?.pin_code, selectedDeliveryOptionId, couponCode, refreshServerPreview]);

  if (!user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14 text-center">
        <SeoHead title="Checkout — ARRBRIVA" />
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#1F2937]">
            Sign In to Complete Checkout
          </h1>
          <p className="text-sm text-[#6B7280]">
            Please sign in or create a customer account to select a delivery address and place your order. Your cart items are safely saved.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              to="/login?redirect=/checkout"
              className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
            >
              Sign In
            </Link>
            <Link
              to="/register?redirect=/checkout"
              className="px-6 py-2.5 rounded-md border border-[#1B4332] text-[#1B4332] hover:bg-[#EEF4EC] text-sm font-semibold"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-14 text-center">
        <SeoHead title="Checkout — ARRBRIVA" />
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#1F2937]">Your Cart is Empty</h1>
          <p className="text-sm text-[#6B7280]">Add fresh items to your cart before checking out.</p>
          <Link
            to="/shop"
            className="inline-block px-6 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold"
          >
            Shop Products
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateIndianMobile(addrMobile)) {
      showToast('Please enter a valid 10-digit Indian mobile number', 'error');
      return;
    }
    if (!validatePinCode(addrPin)) {
      showToast('Please enter a valid 6-digit Indian PIN code', 'error');
      return;
    }
    setSavingAddr(true);
    try {
      const res = await apiRequest<{ address: UserAddress }>('/api/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          full_name: addrName,
          mobile: addrMobile,
          house_flat: addrHouse,
          building_name: addrBuilding,
          street: addrStreet,
          area: addrArea,
          landmark: addrLandmark,
          city: addrCity,
          state: addrState,
          pin_code: addrPin,
          delivery_instructions: addrInstr,
          is_default: addresses.length === 0,
        }),
      });
      setAddresses((prev) => [res.address, ...prev]);
      setSelectedAddressId(res.address.id);
      setShowNewAddressForm(false);
      showToast('Delivery address saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address', 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (placingOrder || !selectedAddress) return;
    setPlacingOrder(true);
    try {
      const res = await apiRequest<{
        order: Order;
        razorpayOrder: { keyId: string; orderId: string; amount: number; currency: string } | null;
      }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          items: cart.map((c) => ({ variant_id: c.variant_id, quantity: c.quantity })),
          address_id: selectedAddress.id,
          delivery_option_id: selectedDeliveryOptionId,
          coupon_code: couponCode || undefined,
          payment_method: paymentMethod,
          notes: orderNotes,
          idempotency_key: idempotencyKey,
        }),
      });

      if (paymentMethod === 'cod') {
        try {
          window.sessionStorage.removeItem(CART_COUPON_STORAGE_KEY);
        } catch {
          // ignore
        }
        await refreshCart();
        showToast('Order placed successfully!', 'success');
        navigate(`/order-confirmation/${res.order.order_number}`);
        return;
      }

      if (paymentMethod === 'razorpay' && res.razorpayOrder) {
        const loaded = await loadRazorpayScript();
        if (!loaded || !window.Razorpay) {
          showToast('Failed to load Razorpay Checkout SDK. Please try again.', 'error');
          setPlacingOrder(false);
          return;
        }

        const rzp = new window.Razorpay({
          key: res.razorpayOrder.keyId,
          amount: res.razorpayOrder.amount,
          currency: res.razorpayOrder.currency,
          name: 'ARRBRIVA',
          description: `Order ${res.order.order_number}`,
          order_id: res.razorpayOrder.orderId,
          prefill: {
            name: user.full_name,
            email: user.email,
            contact: selectedAddress.mobile,
          },
          theme: { color: '#1B4332' },
          handler: async (response: Record<string, string>) => {
            try {
              const verifyRes = await apiRequest<{ verified: boolean; order: Order }>(
                '/api/payments/razorpay/verify',
                {
                  method: 'POST',
                  body: JSON.stringify({
                    order_number: res.order.order_number,
                    razorpay_order_id: response.razorpay_order_id,
                    razorpay_payment_id: response.razorpay_payment_id,
                    razorpay_signature: response.razorpay_signature,
                  }),
                }
              );
              if (verifyRes.verified) {
                try {
                  window.sessionStorage.removeItem(CART_COUPON_STORAGE_KEY);
                } catch {
                  // ignore
                }
                await refreshCart();
                showToast('Payment verified and order confirmed!', 'success');
                navigate(`/order-confirmation/${verifyRes.order.order_number}`);
              }
            } catch (err) {
              showToast(
                err instanceof Error ? err.message : 'Payment verification failed',
                'error'
              );
            } finally {
              setPlacingOrder(false);
            }
          },
          modal: {
            ondismiss: async () => {
              await apiRequest('/api/payments/razorpay/failed', {
                method: 'POST',
                body: JSON.stringify({
                  order_number: res.order.order_number,
                  reason: 'Payment modal closed by customer',
                }),
              }).catch(() => undefined);
              showToast('Payment was cancelled before completion.', 'error');
              setPlacingOrder(false);
            },
          },
        });

        rzp.on('payment.failed', async (resp: Record<string, unknown>) => {
          await apiRequest('/api/payments/razorpay/failed', {
            method: 'POST',
            body: JSON.stringify({
              order_number: res.order.order_number,
              reason: JSON.stringify(resp.error || 'Payment failed'),
            }),
          }).catch(() => undefined);
          showToast('Payment failed. No charges were confirmed.', 'error');
          setPlacingOrder(false);
        });

        rzp.open();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to place order', 'error');
      setPlacingOrder(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <SeoHead title="Checkout — ARRBRIVA" />

      <h1 className="font-display text-3xl font-semibold text-[#1F2937] mb-6">Checkout</h1>

      {/* 5-Step Progress Indicator */}
      <nav aria-label="Checkout progress" className="mb-8 bg-white border border-[#E5E7EB] rounded-xl p-4 sm:p-5">
        <ol className="flex items-center justify-between gap-2">
          {STEPS.map((s, idx) => {
            const done = step > s.num;
            const current = step === s.num;
            return (
              <li key={s.num} className="flex-1 flex items-center">
                <button
                  type="button"
                  onClick={() => s.num < step && setStep(s.num)}
                  disabled={s.num > step}
                  className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2 text-left"
                >
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                      done
                        ? 'bg-[#2D6A4F] text-white'
                        : current
                        ? 'bg-[#1B4332] text-white ring-4 ring-[#EEF4EC]'
                        : 'bg-[#F3F4F6] text-[#6B7280]'
                    }`}
                  >
                    {done ? <Check className="w-3.5 h-3.5" /> : s.num}
                  </span>
                  <span
                    className={`text-xs font-semibold ${
                      current ? 'text-[#1B4332]' : done ? 'text-[#2D6A4F]' : 'text-[#6B7280]'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
                {idx < STEPS.length - 1 && (
                  <div
                    className={`hidden sm:block flex-1 h-0.5 mx-3 ${
                      step > s.num ? 'bg-[#2D6A4F]' : 'bg-[#E5E7EB]'
                    }`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-8 items-start">
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8">
          {/* STEP 1: CART REVIEW */}
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-[#1F2937]">
                Step 1: Review Your Items
              </h2>
              <ul className="divide-y divide-[#F3F4F6]">
                {cart.map((item) => (
                  <li key={item.variant_id} className="py-3 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={item.main_image}
                        alt={item.product_name}
                        className="w-12 h-12 object-contain rounded border border-[#E5E7EB]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1F2937]">{item.product_name}</p>
                        <p className="text-xs text-[#6B7280]">
                          {item.pack_size} × {item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#1F2937] tabular-nums">
                      {formatINR(item.unit_price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
                <Link to="/cart" className="text-sm font-medium text-[#1B4332] hover:underline">
                  Edit Cart
                </Link>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>Continue to Address</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: DELIVERY ADDRESS */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-semibold text-[#1F2937]">
                  Step 2: Delivery Address
                </h2>
                <button
                  type="button"
                  onClick={() => setShowNewAddressForm((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1B4332] hover:underline"
                >
                  <Plus className="w-4 h-4" />
                  <span>{showNewAddressForm ? 'Cancel New Address' : 'Add New Address'}</span>
                </button>
              </div>

              {addresses.length > 0 && (
                <div className="space-y-3">
                  {addresses.map((addr) => {
                    const active = addr.id === selectedAddressId;
                    return (
                      <label
                        key={addr.id}
                        className={`block border rounded-lg p-4 cursor-pointer transition-colors ${
                          active
                            ? 'border-[#1B4332] bg-[#FAF9F5]'
                            : 'border-[#E5E7EB] hover:border-[#9CA3AF]'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="radio"
                            name="selectedAddress"
                            checked={active}
                            onChange={() => setSelectedAddressId(addr.id)}
                            className="mt-1 text-[#1B4332]"
                          />
                          <div className="text-sm flex-1">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-[#1F2937]">{addr.label}</span>
                              {addr.is_default === 1 && (
                                <span className="text-xs text-[#2D6A4F] font-medium">· Default</span>
                              )}
                            </div>
                            <p className="font-medium text-[#1F2937] mt-1">{addr.full_name}</p>
                            <p className="text-[#4B5563]">
                              {addr.house_flat}
                              {addr.building_name ? `, ${addr.building_name}` : ''}, {addr.street},{' '}
                              {addr.area}
                              {addr.landmark ? ` (Near ${addr.landmark})` : ''}
                            </p>
                            <p className="text-[#4B5563]">
                              {addr.city}, {addr.state} — {addr.pin_code}
                            </p>
                            <p className="text-xs text-[#6B7280] mt-1">{addr.mobile}</p>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {zoneError && (
                <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{zoneError}</span>
                </div>
              )}

              {showNewAddressForm && (
                <form
                  onSubmit={handleSaveAddress}
                  className="bg-[#FAF9F5] border border-[#E5E7EB] rounded-lg p-5 space-y-4"
                >
                  <h3 className="text-sm font-semibold text-[#1F2937]">New Delivery Address</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <label htmlFor="addr-label" className="block text-xs font-medium mb-1">Address Type</label>
                      <select
                        id="addr-label"
                        value={addrLabel}
                        onChange={(e) => setAddrLabel(e.target.value as 'Home' | 'Work' | 'Other')}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      >
                        <option value="Home">Home</option>
                        <option value="Work">Work</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="addr-name" className="block text-xs font-medium mb-1">Full Name *</label>
                      <input
                        id="addr-name"
                        required
                        value={addrName}
                        onChange={(e) => setAddrName(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-mobile" className="block text-xs font-medium mb-1">Mobile Number *</label>
                      <input
                        id="addr-mobile"
                        required
                        placeholder="10-digit Indian mobile"
                        value={addrMobile}
                        onChange={(e) => setAddrMobile(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-pin" className="block text-xs font-medium mb-1">PIN Code *</label>
                      <input
                        id="addr-pin"
                        required
                        placeholder="e.g. 410501"
                        value={addrPin}
                        onChange={(e) => setAddrPin(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-house" className="block text-xs font-medium mb-1">House / Flat No. *</label>
                      <input
                        id="addr-house"
                        required
                        value={addrHouse}
                        onChange={(e) => setAddrHouse(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-building" className="block text-xs font-medium mb-1">Building Name</label>
                      <input
                        id="addr-building"
                        value={addrBuilding}
                        onChange={(e) => setAddrBuilding(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-street" className="block text-xs font-medium mb-1">Street *</label>
                      <input
                        id="addr-street"
                        required
                        value={addrStreet}
                        onChange={(e) => setAddrStreet(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-area" className="block text-xs font-medium mb-1">Area / Locality *</label>
                      <input
                        id="addr-area"
                        required
                        value={addrArea}
                        onChange={(e) => setAddrArea(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-landmark" className="block text-xs font-medium mb-1">Landmark</label>
                      <input
                        id="addr-landmark"
                        value={addrLandmark}
                        onChange={(e) => setAddrLandmark(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-city" className="block text-xs font-medium mb-1">City *</label>
                      <input
                        id="addr-city"
                        required
                        value={addrCity}
                        onChange={(e) => setAddrCity(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-state" className="block text-xs font-medium mb-1">State *</label>
                      <input
                        id="addr-state"
                        required
                        value={addrState}
                        onChange={(e) => setAddrState(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="addr-instr" className="block text-xs font-medium mb-1">Delivery Instructions</label>
                      <input
                        id="addr-instr"
                        value={addrInstr}
                        onChange={(e) => setAddrInstr(e.target.value)}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={savingAddr}
                    className="px-5 py-2 rounded-md bg-[#1B4332] text-white text-xs font-semibold"
                  >
                    {savingAddr ? 'Saving...' : 'Save Address'}
                  </button>
                </form>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={!selectedAddress || Boolean(zoneError) || Boolean(previewError)}
                  onClick={() => setStep(3)}
                  className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>Continue to Delivery</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: DELIVERY OPTIONS */}
          {step === 3 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-[#1F2937]">
                Step 3: Delivery Options
              </h2>
              {zone && (
                <div className="p-3 rounded-lg bg-[#EEF4EC] text-xs text-[#1B4332] flex items-center gap-2">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>
                    Delivering to <strong>{zone.city}, {zone.state} ({zone.pin_code})</strong> —{' '}
                    {zone.estimated_delivery_text}
                  </span>
                </div>
              )}
              <div className="space-y-3">
                {(zone?.delivery_options || []).map((opt) => (
                  <label
                    key={opt.id}
                    className={`flex items-start justify-between gap-4 border rounded-lg p-4 cursor-pointer ${
                      selectedDeliveryOptionId === opt.id
                        ? 'border-[#1B4332] bg-[#FAF9F5]'
                        : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="deliveryOption"
                        checked={selectedDeliveryOptionId === opt.id}
                        onChange={() => setSelectedDeliveryOptionId(opt.id)}
                        className="mt-1 text-[#1B4332]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1F2937]">{opt.label}</p>
                        <p className="text-xs text-[#6B7280] mt-0.5">{opt.description}</p>
                      </div>
                    </div>
                    <span className="text-sm font-semibold text-[#1B4332] tabular-nums">
                      {opt.extra_charge > 0 ? `+${formatINR(opt.extra_charge)}` : 'Included'}
                    </span>
                  </label>
                ))}
              </div>
              <div>
                <label htmlFor="checkout-notes" className="block text-xs font-medium text-[#374151] mb-1">
                  Order Notes (Optional)
                </label>
                <input
                  id="checkout-notes"
                  type="text"
                  value={orderNotes}
                  onChange={(e) => setOrderNotes(e.target.value)}
                  placeholder="Any delivery timing or packing preference..."
                  className="w-full px-3 py-2 rounded-md border border-[#D1D5DB] text-sm"
                />
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>Continue to Payment</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: PAYMENT METHOD */}
          {step === 4 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-[#1F2937]">
                Step 4: Payment Method
              </h2>

              <div className="space-y-3">
                <label
                  className={`block border rounded-lg p-4 ${
                    !paymentGateway.razorpayConfigured
                      ? 'border-[#E5E7EB] bg-[#F9FAFB] opacity-80 cursor-not-allowed'
                      : paymentMethod === 'razorpay'
                      ? 'border-[#1B4332] bg-[#FAF9F5] cursor-pointer'
                      : 'border-[#E5E7EB] cursor-pointer'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      disabled={!paymentGateway.razorpayConfigured}
                      checked={paymentMethod === 'razorpay'}
                      onChange={() => setPaymentMethod('razorpay')}
                      className="mt-1 text-[#1B4332]"
                    />
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-[#1F2937] flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-[#1B4332]" />
                          <span>Razorpay (UPI, Cards, Net Banking)</span>
                        </span>
                        <span className="text-xs text-[#6B7280]">
                          {paymentGateway.razorpayConfigured
                            ? paymentGateway.razorpayMode === 'live'
                              ? 'Live Mode'
                              : 'Test Mode'
                            : 'Credentials Not Configured'}
                        </span>
                      </div>
                      <p className="text-xs text-[#6B7280] mt-1">
                        {paymentGateway.razorpayConfigured
                          ? 'Pay securely via UPI apps, Debit/Credit Cards, or Net Banking with server-verified Razorpay checkout.'
                          : 'Razorpay API keys (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET) are not configured on the server yet. Cash on Delivery is selected below.'}
                      </p>
                    </div>
                  </div>
                </label>

                {codAvailable && (
                  <label
                    className={`block border rounded-lg p-4 cursor-pointer ${
                      paymentMethod === 'cod' ? 'border-[#1B4332] bg-[#FAF9F5]' : 'border-[#E5E7EB]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'cod'}
                        onChange={() => setPaymentMethod('cod')}
                        className="mt-1 text-[#1B4332]"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#1F2937] flex items-center gap-2">
                          <Truck className="w-4 h-4 text-[#1B4332]" />
                          <span>Cash on Delivery (COD)</span>
                        </p>
                        <p className="text-xs text-[#6B7280] mt-1">
                          Pay via cash or UPI upon delivery at your doorstep.
                        </p>
                      </div>
                    </div>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={paymentMethod === 'razorpay' && !paymentGateway.razorpayConfigured}
                  onClick={() => setStep(5)}
                  className="px-6 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF] text-white text-sm font-semibold inline-flex items-center gap-2"
                >
                  <span>Review & Confirm</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: FINAL CONFIRMATION */}
          {step === 5 && (
            <div className="space-y-5">
              <h2 className="font-display text-xl font-semibold text-[#1F2937]">
                Step 5: Final Order Confirmation
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="border border-[#E5E7EB] rounded-lg p-4">
                  <p className="text-xs font-semibold text-[#6B7280] mb-1">Deliver To</p>
                  {selectedAddress && (
                    <>
                      <p className="font-semibold text-[#1F2937]">{selectedAddress.full_name}</p>
                      <p className="text-[#4B5563] text-xs mt-1">
                        {selectedAddress.house_flat}, {selectedAddress.street}, {selectedAddress.area},{' '}
                        {selectedAddress.city}, {selectedAddress.state} — {selectedAddress.pin_code}
                      </p>
                      <p className="text-xs text-[#6B7280] mt-1">{selectedAddress.mobile}</p>
                    </>
                  )}
                </div>
                <div className="border border-[#E5E7EB] rounded-lg p-4">
                  <p className="text-xs font-semibold text-[#6B7280] mb-1">Payment & Delivery</p>
                  <p className="font-semibold text-[#1F2937]">
                    {paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay Online Payment'}
                  </p>
                  <p className="text-xs text-[#4B5563] mt-1">
                    {zone?.delivery_options.find((o) => o.id === selectedDeliveryOptionId)?.label ||
                      'Standard Fresh Delivery'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-[#2D6A4F] bg-[#EEF4EC] p-3 rounded-lg">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>All prices, discounts, and delivery fees are verified by the server at checkout.</span>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5563]"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Back</span>
                </button>
                <button
                  type="button"
                  disabled={placingOrder || Boolean(previewError)}
                  onClick={handlePlaceOrder}
                  data-testid="place-order-button"
                  className="px-7 py-3 rounded-md bg-[#1B4332] hover:bg-[#132E21] disabled:bg-[#E5E7EB] text-white text-sm font-semibold transition-colors"
                >
                  {placingOrder
                    ? 'Processing...'
                    : paymentMethod === 'razorpay'
                    ? 'Pay with Razorpay'
                    : 'Place Order'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Order Summary Sidebar */}
        <aside className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 sticky top-24">
          <h3 className="font-display text-lg font-semibold text-[#1F2937]">Order Total</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-[#4B5563]">
              <span>Items Subtotal</span>
              <span className="tabular-nums font-medium text-[#1F2937]">
                {formatINR(previewTotals?.subtotal ?? cart.reduce((s, i) => s + i.unit_price * i.quantity, 0))}
              </span>
            </div>
            {(previewTotals?.discountAmount ?? 0) > 0 && (
              <div className="flex justify-between text-[#2D6A4F]">
                <span>Discount ({couponCode})</span>
                <span className="tabular-nums font-medium">
                  -{formatINR(previewTotals!.discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-[#4B5563]">
              <span>Delivery</span>
              <span className="tabular-nums font-medium text-[#1F2937]">
                {previewTotals
                  ? previewTotals.deliveryCharge === 0
                    ? 'Free'
                    : formatINR(previewTotals.deliveryCharge)
                  : '—'}
              </span>
            </div>
            {(previewTotals?.taxAmount ?? 0) > 0 && (
              <div className="flex justify-between text-[#4B5563]">
                <span>Tax</span>
                <span className="tabular-nums font-medium text-[#1F2937]">
                  {formatINR(previewTotals!.taxAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between pt-3 border-t border-[#E5E7EB] text-base font-bold text-[#1F2937]">
              <span>Grand Total</span>
              <span className="tabular-nums">
                {previewTotals ? formatINR(previewTotals.grandTotal) : 'Calculating...'}
              </span>
            </div>
          </div>

          <div className="pt-2 border-t border-[#F3F4F6]">
            <label htmlFor="checkout-coupon" className="block text-xs font-medium text-[#6B7280] mb-1">
              Coupon Code
            </label>
            <div className="flex gap-2">
              <input
                id="checkout-coupon"
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                placeholder="Coupon code"
                className="flex-1 px-2.5 py-1.5 rounded border border-[#D1D5DB] text-xs font-mono uppercase"
              />
              <button
                type="button"
                onClick={() => refreshServerPreview(selectedAddress?.pin_code, selectedDeliveryOptionId, couponCode)}
                className="px-3 py-1.5 rounded bg-[#EEF4EC] text-[#1B4332] text-xs font-semibold"
              >
                Apply
              </button>
            </div>
          </div>

          {previewError && <p className="text-xs text-[#B91C1C]">{previewError}</p>}
        </aside>
      </div>
    </div>
  );
}
