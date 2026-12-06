import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';
import type { Coupon, Order, OrderStatus } from '../../types';
import { ORDER_STATUS_FLOW, formatINR } from '../../utils/commerce';
import { useStore } from '../../context/StoreContext';

export function AdminOrdersView() {
  const { showToast } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    const res = await apiRequest<{ orders: Order[] }>(`/api/admin/orders?${params.toString()}`);
    setOrders(res.orders);
  }, [search, statusFilter]);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const updateStatus = async (orderId: number, newStatus: OrderStatus) => {
    try {
      const res = await apiRequest<{ order: Order }>(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ order_status: newStatus }),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      if (selectedOrder?.id === orderId) setSelectedOrder(res.order);
      showToast(`Order updated to ${newStatus}`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const processRefund = async (order: Order) => {
    try {
      const res = await apiRequest<{ order: Order }>(`/api/admin/orders/${order.id}/refund`, {
        method: 'POST',
        body: JSON.stringify({ refund_status: 'processed', refund_amount: order.grand_total }),
      });
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.order : o)));
      setSelectedOrder(res.order);
      showToast('Refund recorded and order cancelled', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Refund failed', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search order ID or customer..."
          className="px-3 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm w-64"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm"
        >
          <option value="all">All Statuses</option>
          {[...ORDER_STATUS_FLOW, 'Cancelled'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {selectedOrder && (
        <div className="bg-white border border-[#1B4332] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E5E7EB]">
            <div>
              <h2 className="font-mono text-lg font-bold text-[#1B4332]">{selectedOrder.order_number}</h2>
              <p className="text-xs text-[#6B7280]">
                {selectedOrder.customer_name} · {selectedOrder.customer_email} · {selectedOrder.customer_mobile}
              </p>
            </div>
            <button type="button" onClick={() => setSelectedOrder(null)} className="text-xs font-semibold text-[#6B7280]">
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="font-semibold text-[#1F2937] mb-1">Delivery Address</p>
              <p className="text-[#4B5563]">
                {selectedOrder.delivery_address.house_flat}, {selectedOrder.delivery_address.street},{' '}
                {selectedOrder.delivery_address.area}, {selectedOrder.delivery_address.city},{' '}
                {selectedOrder.delivery_address.state} — {selectedOrder.delivery_address.pin_code}
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#1F2937] mb-1">Payment</p>
              <p className="text-[#4B5563]">
                {selectedOrder.payment_method.toUpperCase()} · Status: <strong>{selectedOrder.payment_status}</strong> · Total:{' '}
                <strong className="tabular-nums">{formatINR(selectedOrder.grand_total)}</strong>
              </p>
            </div>
          </div>
          <ul className="divide-y divide-[#F3F4F6] text-xs border border-[#E5E7EB] rounded-lg">
            {selectedOrder.items.map((it) => (
              <li key={it.id} className="p-2.5 flex justify-between">
                <span>
                  {it.product_name} ({it.pack_size}) × {it.quantity}
                </span>
                <span className="font-semibold tabular-nums">{formatINR(it.line_total)}</span>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs font-semibold">Update Order Status:</label>
            <select
              value={selectedOrder.order_status}
              onChange={(e) => updateStatus(selectedOrder.id, e.target.value as OrderStatus)}
              className="px-3 py-1.5 rounded border border-[#D1D5DB] text-xs font-medium"
            >
              {[...ORDER_STATUS_FLOW, 'Cancelled'].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            {selectedOrder.payment_status === 'paid' && (
              <button
                type="button"
                onClick={() => processRefund(selectedOrder)}
                className="ml-auto px-3 py-1.5 rounded border border-[#FECACA] text-[#B91C1C] text-xs font-semibold"
              >
                Mark Refunded
              </button>
            )}
          </div>
        </div>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
              <tr>
                <th className="py-3 px-4 font-semibold">Order ID</th>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold">Payment</th>
                <th className="py-3 px-4 font-semibold text-right">Amount</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3F4F6]">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#6B7280]">
                    No orders match your filter.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-[#1B4332]">
                      {ord.order_number}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#1F2937]">{ord.customer_name}</p>
                      <p className="text-[#6B7280]">{ord.customer_email}</p>
                    </td>
                    <td className="py-3 px-4 capitalize">
                      {ord.payment_method} ({ord.payment_status})
                    </td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {formatINR(ord.grand_total)}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Status for ${ord.order_number}`}
                        value={ord.order_status}
                        onChange={(e) => updateStatus(ord.id, e.target.value as OrderStatus)}
                        className="px-2 py-1 rounded border border-[#D1D5DB] bg-white text-xs"
                      >
                        {[...ORDER_STATUS_FLOW, 'Cancelled'].map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className="text-[#1B4332] font-semibold hover:underline"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminCustomersView() {
  const { showToast } = useStore();
  const [customers, setCustomers] = useState<
    {
      id: number;
      full_name: string;
      email: string;
      mobile: string;
      is_active: number;
      order_count: number;
      total_spent: number;
      created_at: string;
    }[]
  >([]);
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    const res = await apiRequest<{ customers: typeof customers }>('/api/admin/customers');
    setCustomers(res.customers);
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const toggleStatus = async (id: number, current: number) => {
    await apiRequest(`/api/admin/customers/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: current ? 0 : 1 }),
    });
    showToast('Customer status updated', 'info');
    load();
  };

  const filtered = customers.filter(
    (c) =>
      !search.trim() ||
      c.full_name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-5">
      <input
        type="text"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder="Search customers by name or email..."
        className="px-3 py-2 rounded-md border border-[#D1D5DB] bg-white text-sm w-72"
      />
      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
            <tr>
              <th className="py-3 px-4 font-semibold">Customer</th>
              <th className="py-3 px-4 font-semibold">Mobile</th>
              <th className="py-3 px-4 font-semibold text-right">Orders</th>
              <th className="py-3 px-4 font-semibold text-right">Total Spent</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#6B7280]">
                  No registered customers yet.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#1F2937]">{c.full_name}</p>
                    <p className="text-[#6B7280]">{c.email}</p>
                  </td>
                  <td className="py-3 px-4">{c.mobile || '—'}</td>
                  <td className="py-3 px-4 text-right tabular-nums">{c.order_count}</td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums">
                    {formatINR(c.total_spent)}
                  </td>
                  <td className="py-3 px-4">{c.is_active ? 'Active' : 'Suspended'}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStatus(c.id, c.is_active)}
                      className="text-[#1B4332] font-semibold hover:underline"
                    >
                      {c.is_active ? 'Suspend' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminPaymentsView() {
  const [payments, setPayments] = useState<
    {
      id: number;
      order_number: string;
      customer_name: string;
      gateway: string;
      gateway_order_id: string | null;
      gateway_payment_id: string | null;
      amount: number;
      status: string;
      refund_status: string | null;
      created_at: string;
    }[]
  >([]);
  const [gw, setGw] = useState<{ configured: boolean; mode: string; webhookConfigured: boolean } | null>(
    null
  );

  useEffect(() => {
    apiRequest<{ payments: typeof payments; gatewayStatus: typeof gw }>('/api/admin/payments')
      .then((res) => {
        setPayments(res.payments);
        setGw(res.gatewayStatus);
      })
      .catch(() => undefined);
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E7EB] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#1F2937]">
            Razorpay Gateway Configuration
          </h2>
          <p className="text-xs text-[#6B7280] mt-1">
            Configured via server environment variables (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET).
          </p>
        </div>
        <div className="text-xs font-semibold">
          Status:{' '}
          <span className={gw?.configured ? 'text-[#2D6A4F]' : 'text-[#D97706]'}>
            {gw?.configured ? `Configured (${gw.mode.toUpperCase()} mode)` : 'Unconfigured (COD active)'}
          </span>
          {' · '}
          Webhook: {gw?.webhookConfigured ? 'Active' : 'Unconfigured'}
        </div>
      </div>

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
            <tr>
              <th className="py-3 px-4 font-semibold">Order</th>
              <th className="py-3 px-4 font-semibold">Gateway</th>
              <th className="py-3 px-4 font-semibold">Gateway Payment ID</th>
              <th className="py-3 px-4 font-semibold text-right">Amount</th>
              <th className="py-3 px-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {payments.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#6B7280]">
                  No payment records yet.
                </td>
              </tr>
            ) : (
              payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-mono font-semibold">{p.order_number}</td>
                  <td className="py-3 px-4 uppercase">{p.gateway}</td>
                  <td className="py-3 px-4 font-mono text-[#6B7280]">
                    {p.gateway_payment_id || p.gateway_order_id || '—'}
                  </td>
                  <td className="py-3 px-4 text-right font-semibold tabular-nums">
                    {formatINR(p.amount)}
                  </td>
                  <td className="py-3 px-4 capitalize">
                    {p.status} {p.refund_status ? `(Refund: ${p.refund_status})` : ''}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminCouponsView() {
  const { showToast } = useStore();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [form, setForm] = useState<Partial<Coupon> | null>(null);

  const load = useCallback(async () => {
    const res = await apiRequest<{ coupons: Coupon[] }>('/api/admin/coupons');
    setCoupons(res.coupons);
  }, []);

  useEffect(() => {
    load().catch(() => undefined);
  }, [load]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    try {
      if (form.id) {
        await apiRequest(`/api/admin/coupons/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
      } else {
        await apiRequest('/api/admin/coupons', {
          method: 'POST',
          body: JSON.stringify(form),
        });
      }
      setForm(null);
      load();
      showToast('Coupon saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save failed', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    await apiRequest(`/api/admin/coupons/${id}`, { method: 'DELETE' });
    load();
    showToast('Coupon deleted', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() =>
            setForm({
              code: '',
              description: '',
              discount_type: 'percentage',
              discount_value: 10,
              min_order_value: 200,
              max_discount: 100,
              usage_limit: 100,
              expires_at: '2027-12-31',
              is_active: 1,
            })
          }
          className="px-4 py-2 rounded-md bg-[#1B4332] text-white text-sm font-semibold"
        >
          + Create Coupon
        </button>
      </div>

      {form && (
        <form onSubmit={handleSave} className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-4 text-sm">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <input required placeholder="CODE" value={form.code || ''} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} className="px-3 py-2 rounded border border-[#D1D5DB] font-mono uppercase" />
            <select value={form.discount_type} onChange={(e) => setForm({ ...form, discount_type: e.target.value as 'percentage' | 'fixed' })} className="px-3 py-2 rounded border border-[#D1D5DB]">
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount (₹)</option>
            </select>
            <input type="number" required placeholder="Value" value={form.discount_value ?? 10} onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value) })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
            <input type="number" placeholder="Min Order ₹" value={form.min_order_value ?? 0} onChange={(e) => setForm({ ...form, min_order_value: Number(e.target.value) })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input placeholder="Description" value={form.description || ''} onChange={(e) => setForm({ ...form, description: e.target.value })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
            <input type="number" placeholder="Max Discount ₹ (optional)" value={form.max_discount ?? ''} onChange={(e) => setForm({ ...form, max_discount: e.target.value ? Number(e.target.value) : null })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
            <input type="date" value={(form.expires_at || '').slice(0, 10)} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="px-3 py-2 rounded border border-[#D1D5DB]" />
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={Boolean(form.is_active)} onChange={(e) => setForm({ ...form, is_active: e.target.checked ? 1 : 0 })} />
            <span>Active</span>
          </label>
          <div className="flex gap-2">
            <button type="submit" className="px-5 py-2 rounded bg-[#1B4332] text-white text-xs font-semibold">Save Coupon</button>
            <button type="button" onClick={() => setForm(null)} className="px-4 py-2 rounded border border-[#D1D5DB] text-xs font-semibold">Cancel</button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#FAF9F5] border-b border-[#E5E7EB] text-[#6B7280]">
            <tr>
              <th className="py-3 px-4 font-semibold">Code</th>
              <th className="py-3 px-4 font-semibold">Discount</th>
              <th className="py-3 px-4 font-semibold">Min Order</th>
              <th className="py-3 px-4 font-semibold">Used</th>
              <th className="py-3 px-4 font-semibold">Status</th>
              <th className="py-3 px-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3F4F6]">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="py-3 px-4 font-mono font-bold text-[#1B4332]">{c.code}</td>
                <td className="py-3 px-4">
                  {c.discount_type === 'percentage' ? `${c.discount_value}%` : formatINR(c.discount_value)}
                </td>
                <td className="py-3 px-4 tabular-nums">{formatINR(c.min_order_value)}</td>
                <td className="py-3 px-4 tabular-nums">
                  {c.used_count} {c.usage_limit ? `/ ${c.usage_limit}` : ''}
                </td>
                <td className="py-3 px-4">{c.is_active ? 'Active' : 'Inactive'}</td>
                <td className="py-3 px-4 text-right space-x-2">
                  <button type="button" onClick={() => setForm(c)} className="text-[#1B4332] font-semibold hover:underline">Edit</button>
                  <button type="button" onClick={() => handleDelete(c.id)} className="text-[#B91C1C] font-semibold hover:underline">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
