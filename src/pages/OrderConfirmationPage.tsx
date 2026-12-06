import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Package, ArrowRight } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Order } from '../types';
import { formatINR } from '../utils/commerce';
import SeoHead from '../components/SeoHead';

export default function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderNumber) return;
    apiRequest<{ order: Order }>(`/api/orders/${orderNumber}`)
      .then((res) => setOrder(res.order))
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-14">
        <div className="h-64 bg-[#E5E7EB] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <SeoHead title={`Order ${orderNumber} Confirmed — ARRBRIVA`} />

      <div className="bg-white border border-[#E5E7EB] rounded-2xl p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-full bg-[#EEF4EC] text-[#1B4332] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-8 h-8" />
        </div>
        <h1 className="font-display text-3xl font-semibold text-[#1F2937]">
          Thank You for Your Order
        </h1>
        <p className="text-sm text-[#4B5563]">
          Order <span className="font-mono font-bold text-[#1B4332]">{orderNumber}</span> has been recorded.
        </p>

        {order && (
          <div className="mt-6 text-left border-t border-[#E5E7EB] pt-6 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs bg-[#FAF9F5] p-4 rounded-lg border border-[#E5E7EB]">
              <div>
                <p className="text-[#6B7280]">Status</p>
                <p className="font-semibold text-[#1B4332] mt-0.5">{order.order_status}</p>
              </div>
              <div>
                <p className="text-[#6B7280]">Payment</p>
                <p className="font-semibold text-[#1F2937] mt-0.5 capitalize">
                  {order.payment_method === 'cod' ? 'Cash on Delivery' : `Razorpay (${order.payment_status})`}
                </p>
              </div>
              <div>
                <p className="text-[#6B7280]">Delivery Option</p>
                <p className="font-semibold text-[#1F2937] mt-0.5">{order.delivery_option}</p>
              </div>
              <div>
                <p className="text-[#6B7280]">Total Amount</p>
                <p className="font-bold text-[#1F2937] mt-0.5 tabular-nums">{formatINR(order.grand_total)}</p>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[#1F2937]">Items Ordered</h2>
              <ul className="divide-y divide-[#F3F4F6] border border-[#E5E7EB] rounded-lg">
                {order.items.map((item) => (
                  <li key={item.id} className="p-3 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <img src={item.product_image} alt="" className="w-10 h-10 object-contain rounded border border-[#E5E7EB]" />
                      <div>
                        <p className="font-medium text-[#1F2937]">{item.product_name}</p>
                        <p className="text-xs text-[#6B7280]">
                          {item.pack_size} × {item.quantity}
                        </p>
                      </div>
                    </div>
                    <span className="font-semibold tabular-nums">{formatINR(item.line_total)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        <div className="pt-4 flex flex-wrap justify-center gap-3">
          <Link
            to={`/track-order?order=${encodeURIComponent(orderNumber || '')}`}
            className="px-5 py-2.5 rounded-md bg-[#1B4332] hover:bg-[#132E21] text-white text-sm font-semibold inline-flex items-center gap-2"
          >
            <Package className="w-4 h-4" />
            <span>Track Order</span>
          </Link>
          <Link
            to="/account/orders"
            className="px-5 py-2.5 rounded-md border border-[#1B4332] text-[#1B4332] hover:bg-[#EEF4EC] text-sm font-semibold inline-flex items-center gap-2"
          >
            <span>My Orders</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
