import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, Package, Search, XCircle } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { OrderStatus } from '../types';
import { ORDER_STATUS_FLOW, formatINR } from '../utils/commerce';
import SeoHead from '../components/SeoHead';

interface TrackingSummary {
  order_number: string;
  order_status: OrderStatus;
  payment_status: string;
  payment_method: string;
  delivery_option: string;
  city: string;
  state: string;
  pin_code: string;
  grand_total: number;
  item_count: number;
  items: { product_name: string; pack_size: string; quantity: number; product_image: string }[];
  created_at: string;
  updated_at: string;
}

export default function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const [orderInput, setOrderInput] = useState(searchParams.get('order') || '');
  const [tracking, setTracking] = useState<TrackingSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const fetchTracking = async (num: string) => {
    const cleaned = num.trim();
    if (!cleaned) return;
    setLoading(true);
    setError('');
    try {
      const res = await apiRequest<{ tracking: TrackingSummary }>(
        `/api/orders/track?orderNumber=${encodeURIComponent(cleaned)}`
      );
      setTracking(res.tracking);
    } catch (err) {
      setTracking(null);
      setError(err instanceof Error ? err.message : 'Order not found');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('order');
    if (initial) {
      setOrderInput(initial);
      fetchTracking(initial);
    }
  }, [searchParams]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchTracking(orderInput);
  };

  const currentIdx = tracking ? ORDER_STATUS_FLOW.indexOf(tracking.order_status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <SeoHead title="Track Order — ARRBRIVA" description="Check the latest fulfillment status of your ARRBRIVA order." />

      <div className="text-center max-w-xl mx-auto mb-8">
        <h1 className="font-display text-3xl font-semibold text-[#1F2937]">Track Your Order</h1>
        <p className="text-sm text-[#6B7280] mt-2">
          Enter your ARRBRIVA order number (e.g., ARB-20261206-1234) to check the latest order progress.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#6B7280] absolute left-3 top-1/2 -translate-y-1/2" />
            <label htmlFor="track-order-input" className="sr-only">Order Number</label>
            <input
              id="track-order-input"
              type="text"
              required
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value.toUpperCase())}
              placeholder="ARB-YYYYMMDD-XXXX"
              className="w-full pl-9 pr-3 py-2.5 rounded-md border border-[#D1D5DB] bg-white text-sm font-mono uppercase focus:outline-none focus:border-[#1B4332]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold"
          >
            {loading ? 'Checking...' : 'Track'}
          </button>
        </form>
        {error && <p className="mt-3 text-sm text-[#B91C1C]">{error}</p>}
      </div>

      {tracking && (
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#E5E7EB]">
            <div>
              <p className="text-xs text-[#6B7280]">Order Number</p>
              <p className="font-mono text-lg font-bold text-[#1B4332]">{tracking.order_number}</p>
            </div>
            <div>
              <p className="text-xs text-[#6B7280]">Destination</p>
              <p className="text-sm font-medium text-[#1F2937]">
                {tracking.city}, {tracking.state} ({tracking.pin_code})
              </p>
            </div>
            <div>
              <p className="text-xs text-[#6B7280]">Order Total</p>
              <p className="text-base font-bold text-[#1F2937] tabular-nums">
                {formatINR(tracking.grand_total)}
              </p>
            </div>
          </div>

          {tracking.order_status === 'Cancelled' ? (
            <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] flex items-center gap-3">
              <XCircle className="w-5 h-5 shrink-0" />
              <div>
                <p className="text-sm font-semibold">Order Cancelled</p>
                <p className="text-xs mt-0.5">This order was cancelled on {new Date(tracking.updated_at).toLocaleString('en-IN')}.</p>
              </div>
            </div>
          ) : (
            <div className="py-2">
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
                {ORDER_STATUS_FLOW.map((status, idx) => {
                  const completed = idx <= currentIdx;
                  return (
                    <div key={status} className="flex flex-col items-center text-center gap-2">
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ${
                          completed
                            ? 'bg-[#1B4332] text-white'
                            : 'bg-[#F3F4F6] text-[#9CA3AF]'
                        }`}
                      >
                        {completed ? <Check className="w-4 h-4" /> : idx + 1}
                      </div>
                      <span
                        className={`text-xs font-medium ${
                          completed ? 'text-[#1B4332] font-semibold' : 'text-[#6B7280]'
                        }`}
                      >
                        {status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <h2 className="text-sm font-semibold text-[#1F2937] mb-3 flex items-center gap-2">
              <Package className="w-4 h-4 text-[#1B4332]" />
              <span>Items ({tracking.item_count})</span>
            </h2>
            <ul className="divide-y divide-[#F3F4F6] border border-[#E5E7EB] rounded-lg">
              {tracking.items.map((item, idx) => (
                <li key={idx} className="p-3 flex items-center justify-between text-sm">
                  <div className="flex items-center gap-3">
                    <img src={item.product_image} alt="" className="w-10 h-10 object-contain rounded border border-[#E5E7EB]" />
                    <span className="font-medium text-[#1F2937]">{item.product_name}</span>
                  </div>
                  <span className="text-xs text-[#6B7280]">
                    {item.pack_size} × {item.quantity}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
