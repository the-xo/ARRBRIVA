import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Users,
  Package,
  Clock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { apiRequest } from '../../lib/api';
import type { Order } from '../../types';
import { formatINR } from '../../utils/commerce';

interface AnalyticsData {
  metrics: {
    totalSales: number;
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    cancelledOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
  };
  lowStockProducts: {
    variant_id: number;
    sku: string;
    pack_size: string;
    stock_qty: number;
    low_stock_threshold: number;
    product_name: string;
  }[];
  recentOrders: Order[];
  charts: {
    dailySales: { date: string; revenue: number; orders: number }[];
    monthlySales: { month: string; revenue: number; orders: number }[];
    statusBreakdown: { status: string; count: number }[];
    topProducts: { product_id: number; product_name: string; units_sold: number; revenue: number }[];
  };
}

export default function AdminDashboardPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<AnalyticsData>('/api/admin/analytics')
      .then(setData)
      .catch(() => undefined)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-[#E5E7EB] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-72 bg-[#E5E7EB] rounded-xl animate-pulse" />
      </div>
    );
  }

  if (!data) return null;

  const { metrics, charts, recentOrders, lowStockProducts } = data;
  const maxDailyRev = Math.max(1, ...charts.dailySales.map((d) => d.revenue));
  const maxMonthlyRev = Math.max(1, ...charts.monthlySales.map((m) => m.revenue));

  const kpis = [
    { label: 'Total Sales', value: formatINR(metrics.totalSales), icon: IndianRupee },
    { label: 'Total Orders', value: String(metrics.totalOrders), icon: ShoppingBag },
    { label: 'Total Customers', value: String(metrics.totalCustomers), icon: Users },
    { label: 'Active Products', value: String(metrics.totalProducts), icon: Package },
    { label: 'Pending Orders', value: String(metrics.pendingOrders), icon: Clock },
    { label: 'Delivered Orders', value: String(metrics.deliveredOrders), icon: CheckCircle2 },
    { label: 'Low Stock Variants', value: String(metrics.lowStockCount), icon: AlertTriangle },
  ];

  return (
    <div className="space-y-8">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="bg-white border border-[#E5E7EB] rounded-xl p-4">
              <div className="flex items-center justify-between text-[#6B7280] mb-2">
                <span className="text-xs font-medium">{k.label}</span>
                <Icon className="w-4 h-4 text-[#1B4332]" />
              </div>
              <p className="text-xl font-bold text-[#1F2937] tabular-nums">{k.value}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Sales Chart */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#1F2937] mb-1">Daily Sales</h2>
          <p className="text-xs text-[#6B7280] mb-4">Real order revenue by day</p>
          {charts.dailySales.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-12 text-center">
              No completed or active orders recorded yet. Sales charts will populate automatically as orders arrive.
            </p>
          ) : (
            <div className="flex items-end gap-2 h-44 pt-4">
              {charts.dailySales.map((d) => {
                const hPct = Math.max(8, Math.round((d.revenue / maxDailyRev) * 100));
                return (
                  <div key={d.date} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-mono text-[#1B4332] tabular-nums">
                      {formatINR(d.revenue)}
                    </span>
                    <div
                      className="w-full max-w-[36px] bg-[#1B4332] rounded-t"
                      style={{ height: `${hPct}%` }}
                      title={`${d.date}: ${formatINR(d.revenue)} (${d.orders} orders)`}
                    />
                    <span className="text-[10px] text-[#6B7280] font-mono">
                      {d.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Monthly & Top Products */}
        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6 space-y-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#1F2937] mb-1">
              Monthly Sales & Order Trends
            </h2>
            {charts.monthlySales.length === 0 ? (
              <p className="text-sm text-[#6B7280] py-4">No monthly sales history yet.</p>
            ) : (
              <div className="space-y-2 mt-3">
                {charts.monthlySales.map((m) => (
                  <div key={m.month} className="space-y-1">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="font-mono text-[#374151]">{m.month}</span>
                      <span className="font-semibold text-[#1F2937]">
                        {formatINR(m.revenue)} ({m.orders} orders)
                      </span>
                    </div>
                    <div className="h-2 bg-[#EEF4EC] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#2D6A4F]"
                        style={{ width: `${Math.max(4, Math.round((m.revenue / maxMonthlyRev) * 100))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-[#F3F4F6]">
            <h3 className="text-sm font-semibold text-[#1F2937] mb-2">Top-Selling Products</h3>
            {charts.topProducts.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No product sales recorded yet.</p>
            ) : (
              <ul className="space-y-1.5 text-xs">
                {charts.topProducts.map((tp) => (
                  <li key={tp.product_id} className="flex justify-between tabular-nums">
                    <span className="font-medium text-[#374151]">{tp.product_name}</span>
                    <span className="text-[#1B4332] font-semibold">
                      {tp.units_sold} units · {formatINR(tp.revenue)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Recent Orders & Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-[#E5E7EB] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-[#1F2937]">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-[#1B4332] hover:underline">
              View All →
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <p className="text-sm text-[#6B7280] py-6">No customer orders placed yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E5E7EB] text-[#6B7280]">
                    <th className="py-2 pr-3 font-semibold">Order ID</th>
                    <th className="py-2 pr-3 font-semibold">Customer</th>
                    <th className="py-2 pr-3 font-semibold text-right">Amount</th>
                    <th className="py-2 pl-3 font-semibold text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3F4F6]">
                  {recentOrders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-2.5 pr-3 font-mono font-semibold text-[#1B4332]">
                        {ord.order_number}
                      </td>
                      <td className="py-2.5 pr-3">{ord.customer_name}</td>
                      <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                        {formatINR(ord.grand_total)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-medium text-[#2D6A4F]">
                        {ord.order_status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border border-[#E5E7EB] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-lg font-semibold text-[#1F2937]">Low Stock Alerts</h2>
            <Link to="/admin/inventory" className="text-xs font-semibold text-[#1B4332] hover:underline">
              Manage →
            </Link>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="text-sm text-[#2D6A4F] py-4">All variants are above low-stock thresholds.</p>
          ) : (
            <ul className="divide-y divide-[#F3F4F6] text-xs">
              {lowStockProducts.map((item) => (
                <li key={item.variant_id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-[#1F2937]">
                      {item.product_name} ({item.pack_size})
                    </p>
                    <p className="text-[#6B7280] font-mono">{item.sku}</p>
                  </div>
                  <span className="font-bold text-[#B91C1C] tabular-nums">
                    {item.stock_qty} left
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
