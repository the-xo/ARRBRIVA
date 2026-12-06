import React, { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useNavigate, useParams } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Heart,
  MapPin,
  User as UserIcon,
  LogOut,
  ChevronRight,
  Check,
  Edit2,
  Trash2,
  Plus,
  XCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/api';
import type { Order, UserAddress } from '../types';
import {
  ORDER_STATUS_FLOW,
  canCancelOrder,
  formatINR,
  validateIndianMobile,
  validatePinCode,
} from '../utils/commerce';
import SeoHead from '../components/SeoHead';

export default function AccountPage({
  section = 'overview',
}: {
  section?: 'overview' | 'orders' | 'order-detail' | 'addresses' | 'profile';
}) {
  const { user, logoutUser, refreshUser, showToast, wishlistIds } = useStore();
  const navigate = useNavigate();
  const { orderNumber } = useParams<{ orderNumber: string }>();

  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [addresses, setAddresses] = useState<UserAddress[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Profile edit
  const [profName, setProfName] = useState(user?.full_name || '');
  const [profMobile, setProfMobile] = useState(user?.mobile || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // Address form
  const [editingAddrId, setEditingAddrId] = useState<number | null>(null);
  const [showAddrForm, setShowAddrForm] = useState(false);
  const [addrForm, setAddrForm] = useState({
    label: 'Home' as 'Home' | 'Work' | 'Other',
    full_name: '',
    mobile: '',
    house_flat: '',
    building_name: '',
    street: '',
    area: '',
    landmark: '',
    city: '',
    state: '',
    pin_code: '',
    delivery_instructions: '',
    is_default: false,
  });

  const loadAccountData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [ordRes, addrRes] = await Promise.all([
        apiRequest<{ orders: Order[] }>('/api/orders'),
        apiRequest<{ addresses: UserAddress[] }>('/api/addresses'),
      ]);
      setOrders(ordRes.orders);
      setAddresses(addrRes.addresses);
      if (section === 'order-detail' && orderNumber) {
        const found = ordRes.orders.find((o) => o.order_number === orderNumber);
        if (found) {
          setSelectedOrder(found);
        } else {
          const single = await apiRequest<{ order: Order }>(`/api/orders/${orderNumber}`);
          setSelectedOrder(single.order);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoadingData(false);
    }
  }, [user, section, orderNumber]);

  useEffect(() => {
    if (user) {
      setProfName(user.full_name);
      setProfMobile(user.mobile);
      loadAccountData();
    }
  }, [user, loadAccountData]);

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14 text-center">
        <SeoHead title="My Account — ARRBRIVA" />
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-8 space-y-4">
          <h1 className="font-display text-2xl font-semibold text-[#1F2937]">Sign In Required</h1>
          <p className="text-sm text-[#6B7280]">
            Please sign in to access your orders, saved addresses, and account profile.
          </p>
          <Link
            to="/login?redirect=/account"
            className="inline-block px-6 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold"
          >
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const handleCancelOrder = async (ordNum: string) => {
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${ordNum}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Requested by customer from My Account' }),
      });
      setSelectedOrder(res.order);
      setOrders((prev) => prev.map((o) => (o.order_number === ordNum ? res.order : o)));
      showToast('Order cancelled successfully', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to cancel order', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateIndianMobile(profMobile)) {
      showToast('Please enter a valid 10-digit Indian mobile number', 'error');
      return;
    }
    setSavingProfile(true);
    try {
      await apiRequest('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ full_name: profName, mobile: profMobile }),
      });
      await refreshUser();
      showToast('Profile details updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const openNewAddr = () => {
    setEditingAddrId(null);
    setAddrForm({
      label: 'Home',
      full_name: user.full_name,
      mobile: user.mobile,
      house_flat: '',
      building_name: '',
      street: '',
      area: '',
      landmark: '',
      city: '',
      state: '',
      pin_code: '',
      delivery_instructions: '',
      is_default: addresses.length === 0,
    });
    setShowAddrForm(true);
  };

  const openEditAddr = (addr: UserAddress) => {
    setEditingAddrId(addr.id);
    setAddrForm({
      label: addr.label,
      full_name: addr.full_name,
      mobile: addr.mobile,
      house_flat: addr.house_flat,
      building_name: addr.building_name,
      street: addr.street,
      area: addr.area,
      landmark: addr.landmark,
      city: addr.city,
      state: addr.state,
      pin_code: addr.pin_code,
      delivery_instructions: addr.delivery_instructions,
      is_default: addr.is_default === 1,
    });
    setShowAddrForm(true);
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateIndianMobile(addrForm.mobile)) {
      showToast('Please enter a valid 10-digit Indian mobile number', 'error');
      return;
    }
    if (!validatePinCode(addrForm.pin_code)) {
      showToast('Please enter a valid 6-digit Indian PIN code', 'error');
      return;
    }
    try {
      if (editingAddrId) {
        const res = await apiRequest<{ address: UserAddress }>(`/api/addresses/${editingAddrId}`, {
          method: 'PUT',
          body: JSON.stringify(addrForm),
        });
        setAddresses((prev) => prev.map((a) => (a.id === editingAddrId ? res.address : a)));
      } else {
        const res = await apiRequest<{ address: UserAddress }>('/api/addresses', {
          method: 'POST',
          body: JSON.stringify(addrForm),
        });
        setAddresses((prev) => [res.address, ...prev]);
      }
      setShowAddrForm(false);
      await loadAccountData();
      showToast('Address saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save address', 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiRequest(`/api/addresses/${id}`, { method: 'DELETE' });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      showToast('Address deleted', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete address', 'error');
    }
  };

  const menuLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
      isActive
        ? 'bg-[#EEF4EC] text-[#1B4332] font-semibold'
        : 'text-[#4B5563] hover:bg-[#FAF9F5] hover:text-[#1F2937]'
    }`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <SeoHead title="My Account — ARRBRIVA" />

      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8 items-start">
        {/* Left Sidebar */}
        <aside className="bg-white border border-[#E5E7EB] rounded-xl p-3 space-y-1">
          <NavLink to="/account" end className={menuLinkClass}>
            <LayoutDashboard className="w-4 h-4" />
            <span>Account Overview</span>
          </NavLink>
          <NavLink to="/account/orders" className={menuLinkClass}>
            <Package className="w-4 h-4" />
            <span>My Orders</span>
          </NavLink>
          <Link
            to="/wishlist"
            className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-[#4B5563] hover:bg-[#FAF9F5] hover:text-[#1F2937]"
          >
            <Heart className="w-4 h-4" />
            <span>Wishlist ({wishlistIds.length})</span>
          </Link>
          <NavLink to="/account/addresses" className={menuLinkClass}>
            <MapPin className="w-4 h-4" />
            <span>Saved Addresses</span>
          </NavLink>
          <NavLink to="/account/profile" className={menuLinkClass}>
            <UserIcon className="w-4 h-4" />
            <span>Profile Details</span>
          </NavLink>
          <button
            type="button"
            onClick={async () => {
              await logoutUser();
              navigate('/');
            }}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-[#B91C1C] hover:bg-[#FEF2F2]"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        </aside>

        {/* Main Content */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 min-h-[400px]">
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="pb-4 border-b border-[#E5E7EB]">
                <h1 className="font-display text-2xl font-semibold text-[#1F2937]">
                  Welcome, {user.full_name}
                </h1>
                <p className="text-sm text-[#6B7280] mt-1">
                  {user.email} {user.mobile ? `· ${user.mobile}` : ''}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="border border-[#E5E7EB] rounded-lg p-4">
                  <p className="text-xs text-[#6B7280]">Total Orders</p>
                  <p className="text-2xl font-bold text-[#1F2937] mt-1 tabular-nums">{orders.length}</p>
                </div>
                <div className="border border-[#E5E7EB] rounded-lg p-4">
                  <p className="text-xs text-[#6B7280]">Saved Addresses</p>
                  <p className="text-2xl font-bold text-[#1F2937] mt-1 tabular-nums">{addresses.length}</p>
                </div>
                <div className="border border-[#E5E7EB] rounded-lg p-4">
                  <p className="text-xs text-[#6B7280]">Wishlist Items</p>
                  <p className="text-2xl font-bold text-[#1F2937] mt-1 tabular-nums">{wishlistIds.length}</p>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="font-display text-lg font-semibold text-[#1F2937]">Recent Orders</h2>
                  <Link to="/account/orders" className="text-xs font-semibold text-[#1B4332] hover:underline">
                    View All
                  </Link>
                </div>
                {orders.length === 0 ? (
                  <p className="text-sm text-[#6B7280] py-4">
                    You have not placed any orders yet.{' '}
                    <Link to="/shop" className="text-[#1B4332] font-semibold underline">
                      Browse products
                    </Link>
                  </p>
                ) : (
                  <div className="space-y-3">
                    {orders.slice(0, 3).map((ord) => (
                      <Link
                        key={ord.id}
                        to={`/account/orders/${ord.order_number}`}
                        className="flex items-center justify-between p-4 rounded-lg border border-[#E5E7EB] hover:border-[#1B4332] transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          {ord.items[0]?.product_image && (
                            <img
                              src={ord.items[0].product_image}
                              alt=""
                              className="w-12 h-12 object-contain rounded border border-[#E5E7EB]"
                            />
                          )}
                          <div>
                            <p className="font-mono text-sm font-semibold text-[#1F2937]">
                              Order #{ord.order_number}
                            </p>
                            <p className="text-xs text-[#6B7280]">
                              {new Date(ord.created_at).toLocaleDateString('en-IN')} · {ord.items.length} items
                            </p>
                          </div>
                        </div>
                        <div className="text-right flex items-center gap-3">
                          <div>
                            <p className="text-sm font-bold text-[#1F2937] tabular-nums">
                              {formatINR(ord.grand_total)}
                            </p>
                            <p className="text-xs font-medium text-[#2D6A4F]">{ord.order_status}</p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-[#9CA3AF]" />
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {section === 'orders' && (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-semibold text-[#1F2937]">My Orders</h1>
              {loadingData ? (
                <div className="h-32 bg-[#F3F4F6] rounded animate-pulse" />
              ) : orders.length === 0 ? (
                <div className="py-10 text-center">
                  <p className="text-sm text-[#6B7280] mb-4">No orders placed yet.</p>
                  <Link to="/shop" className="px-5 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold">
                    Start Shopping
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="border border-[#E5E7EB] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <p className="font-mono text-sm font-bold text-[#1B4332]">
                          #{ord.order_number}
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          Placed on {new Date(ord.created_at).toLocaleString('en-IN')} ·{' '}
                          {ord.payment_method === 'cod' ? 'Cash on Delivery' : 'Razorpay'} ({ord.payment_status})
                        </p>
                      </div>
                      <div className="flex items-center gap-4 justify-between sm:justify-end">
                        <div className="text-right">
                          <p className="text-base font-bold text-[#1F2937] tabular-nums">
                            {formatINR(ord.grand_total)}
                          </p>
                          <p className="text-xs font-semibold text-[#2D6A4F]">{ord.order_status}</p>
                        </div>
                        <Link
                          to={`/account/orders/${ord.order_number}`}
                          className="px-4 py-2 rounded-md border border-[#1B4332] text-[#1B4332] text-xs font-semibold hover:bg-[#EEF4EC] whitespace-nowrap"
                        >
                          View Details
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'order-detail' && selectedOrder && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
                <div>
                  <Link to="/account/orders" className="text-xs text-[#1B4332] hover:underline">
                    ← Back to My Orders
                  </Link>
                  <h1 className="font-display text-2xl font-semibold text-[#1F2937] mt-1">
                    Order <span className="font-mono">{selectedOrder.order_number}</span>
                  </h1>
                </div>
                {canCancelOrder(selectedOrder.order_status) && (
                  <button
                    type="button"
                    onClick={() => handleCancelOrder(selectedOrder.order_number)}
                    className="px-4 py-2 rounded-md border border-[#FECACA] text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-semibold"
                  >
                    Cancel Order
                  </button>
                )}
              </div>

              {/* Visual Order Timeline */}
              {selectedOrder.order_status === 'Cancelled' ? (
                <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] flex items-center gap-3">
                  <XCircle className="w-5 h-5 shrink-0" />
                  <div className="text-sm">
                    <p className="font-semibold">Order Cancelled</p>
                    {selectedOrder.cancellation_reason && (
                      <p className="text-xs mt-0.5">{selectedOrder.cancellation_reason}</p>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 py-2">
                  {ORDER_STATUS_FLOW.map((st, idx) => {
                    const currentIdx = ORDER_STATUS_FLOW.indexOf(selectedOrder.order_status);
                    const done = idx <= currentIdx;
                    return (
                      <div key={st} className="flex flex-col items-center text-center gap-1.5">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                            done ? 'bg-[#1B4332] text-white' : 'bg-[#F3F4F6] text-[#9CA3AF]'
                          }`}
                        >
                          {done ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                        </div>
                        <span className={`text-[11px] ${done ? 'font-semibold text-[#1B4332]' : 'text-[#6B7280]'}`}>
                          {st}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="border border-[#E5E7EB] rounded-lg p-4">
                  <p className="text-xs font-semibold text-[#6B7280] mb-1">Delivery Address</p>
                  <p className="font-semibold">{selectedOrder.delivery_address.full_name}</p>
                  <p className="text-xs text-[#4B5563] mt-1">
                    {selectedOrder.delivery_address.house_flat}, {selectedOrder.delivery_address.street},{' '}
                    {selectedOrder.delivery_address.area}, {selectedOrder.delivery_address.city},{' '}
                    {selectedOrder.delivery_address.state} — {selectedOrder.delivery_address.pin_code}
                  </p>
                  <p className="text-xs text-[#6B7280] mt-1">{selectedOrder.delivery_address.mobile}</p>
                </div>
                <div className="border border-[#E5E7EB] rounded-lg p-4">
                  <p className="text-xs font-semibold text-[#6B7280] mb-1">Payment Summary</p>
                  <p className="text-xs text-[#4B5563]">
                    Method: <strong>{selectedOrder.payment_method === 'cod' ? 'Cash on Delivery' : 'Razorpay'}</strong>
                  </p>
                  <p className="text-xs text-[#4B5563]">
                    Status: <strong className="capitalize">{selectedOrder.payment_status}</strong>
                  </p>
                  <div className="mt-2 pt-2 border-t border-[#F3F4F6] space-y-1 text-xs tabular-nums">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span>{formatINR(selectedOrder.subtotal)}</span>
                    </div>
                    {selectedOrder.discount_amount > 0 && (
                      <div className="flex justify-between text-[#2D6A4F]">
                        <span>Discount</span>
                        <span>-{formatINR(selectedOrder.discount_amount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Delivery</span>
                      <span>{formatINR(selectedOrder.delivery_charge)}</span>
                    </div>
                    <div className="flex justify-between font-bold text-sm pt-1">
                      <span>Grand Total</span>
                      <span>{formatINR(selectedOrder.grand_total)}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-sm font-semibold text-[#1F2937] mb-2">Ordered Products</h2>
                <ul className="divide-y divide-[#F3F4F6] border border-[#E5E7EB] rounded-lg">
                  {selectedOrder.items.map((item) => (
                    <li key={item.id} className="p-3 flex items-center justify-between text-sm">
                      <div className="flex items-center gap-3">
                        <img src={item.product_image} alt="" className="w-11 h-11 object-contain rounded border border-[#E5E7EB]" />
                        <div>
                          <p className="font-medium text-[#1F2937]">{item.product_name}</p>
                          <p className="text-xs text-[#6B7280]">
                            {item.pack_size} · {formatINR(item.unit_price)} × {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="font-semibold tabular-nums">{formatINR(item.line_total)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="text-xs text-[#6B7280] pt-2">
                Need help with this order?{' '}
                <Link to={`/contact?order=${selectedOrder.order_number}`} className="text-[#1B4332] font-semibold underline">
                  Contact Support
                </Link>
              </div>
            </div>
          )}

          {section === 'addresses' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-2xl font-semibold text-[#1F2937]">Saved Addresses</h1>
                <button
                  type="button"
                  onClick={openNewAddr}
                  className="px-4 py-2 rounded-md bg-[#1B4332] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Address</span>
                </button>
              </div>

              {showAddrForm && (
                <form onSubmit={handleSaveAddress} className="bg-[#FAF9F5] border border-[#E5E7EB] rounded-lg p-5 space-y-4">
                  <h2 className="text-sm font-semibold text-[#1F2937]">
                    {editingAddrId ? 'Edit Address' : 'New Delivery Address'}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <label className="block text-xs font-medium mb-1">Type</label>
                      <select
                        value={addrForm.label}
                        onChange={(e) => setAddrForm({ ...addrForm, label: e.target.value as 'Home' | 'Work' | 'Other' })}
                        className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white"
                      >
                        <option value="Home">Home</option>
                        <option value="Work">Work</option>
                        <option value="Other">Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Full Name *</label>
                      <input required value={addrForm.full_name} onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Mobile *</label>
                      <input required value={addrForm.mobile} onChange={(e) => setAddrForm({ ...addrForm, mobile: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">PIN Code *</label>
                      <input required value={addrForm.pin_code} onChange={(e) => setAddrForm({ ...addrForm, pin_code: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">House / Flat No. *</label>
                      <input required value={addrForm.house_flat} onChange={(e) => setAddrForm({ ...addrForm, house_flat: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Building Name</label>
                      <input value={addrForm.building_name} onChange={(e) => setAddrForm({ ...addrForm, building_name: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Street *</label>
                      <input required value={addrForm.street} onChange={(e) => setAddrForm({ ...addrForm, street: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Area *</label>
                      <input required value={addrForm.area} onChange={(e) => setAddrForm({ ...addrForm, area: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Landmark</label>
                      <input value={addrForm.landmark} onChange={(e) => setAddrForm({ ...addrForm, landmark: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">City *</label>
                      <input required value={addrForm.city} onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">State *</label>
                      <input required value={addrForm.state} onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Instructions</label>
                      <input value={addrForm.delivery_instructions} onChange={(e) => setAddrForm({ ...addrForm, delivery_instructions: e.target.value })} className="w-full px-3 py-2 rounded border border-[#D1D5DB] bg-white" />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={addrForm.is_default} onChange={(e) => setAddrForm({ ...addrForm, is_default: e.target.checked })} />
                    <span>Set as default delivery address</span>
                  </label>
                  <div className="flex gap-2">
                    <button type="submit" className="px-4 py-2 rounded bg-[#1B4332] text-white text-xs font-semibold">Save Address</button>
                    <button type="button" onClick={() => setShowAddrForm(false)} className="px-4 py-2 rounded border border-[#D1D5DB] text-xs font-semibold">Cancel</button>
                  </div>
                </form>
              )}

              {addresses.length === 0 ? (
                <p className="text-sm text-[#6B7280]">No saved addresses yet.</p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {addresses.map((addr) => (
                    <div key={addr.id} className="border border-[#E5E7EB] rounded-lg p-4 flex flex-col justify-between">
                      <div className="text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#1B4332]">
                            {addr.label} {addr.is_default === 1 && '· Default'}
                          </span>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => openEditAddr(addr)} aria-label="Edit address" className="text-[#4B5563] hover:text-[#1B4332]">
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button type="button" onClick={() => handleDeleteAddress(addr.id)} aria-label="Delete address" className="text-[#4B5563] hover:text-[#DC2626]">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <p className="font-medium mt-1">{addr.full_name}</p>
                        <p className="text-xs text-[#4B5563] mt-1">
                          {addr.house_flat}, {addr.street}, {addr.area}, {addr.city}, {addr.state} — {addr.pin_code}
                        </p>
                        <p className="text-xs text-[#6B7280] mt-1">{addr.mobile}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {section === 'profile' && (
            <div className="max-w-md space-y-5">
              <h1 className="font-display text-2xl font-semibold text-[#1F2937]">Profile Settings</h1>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div>
                  <label htmlFor="prof-email" className="block text-xs font-semibold mb-1">Email Address</label>
                  <input id="prof-email" disabled value={user.email} className="w-full px-3.5 py-2.5 rounded-md border border-[#E5E7EB] bg-[#F9FAFB] text-sm text-[#6B7280]" />
                </div>
                <div>
                  <label htmlFor="prof-name" className="block text-xs font-semibold mb-1">Full Name</label>
                  <input id="prof-name" required value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm" />
                </div>
                <div>
                  <label htmlFor="prof-mobile" className="block text-xs font-semibold mb-1">Mobile Number</label>
                  <input id="prof-mobile" required value={profMobile} onChange={(e) => setProfMobile(e.target.value)} className="w-full px-3.5 py-2.5 rounded-md border border-[#D1D5DB] text-sm" />
                </div>
                <button type="submit" disabled={savingProfile} className="px-6 py-2.5 rounded-md bg-[#1B4332] text-white text-sm font-semibold">
                  {savingProfile ? 'Saving...' : 'Save Changes'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
