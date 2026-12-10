import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  IndianRupee,
  Package,
  ShoppingCart,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { adminApi } from '../../api/services';
import { formatDateTime, formatINR, ORDER_STATUS_STYLES } from '../../utils/formatters';

export default function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: adminApi.getDashboard,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
        <div className="h-80 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  const kpis = [
    { label: 'Total Revenue', value: formatINR(data.totalRevenue), icon: IndianRupee, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/50' },
    { label: 'Total Orders', value: data.totalOrders, icon: ShoppingCart, color: 'text-brand-600 bg-brand-50 dark:bg-brand-950/50' },
    { label: 'Total Users', value: data.totalUsers, icon: Users, color: 'text-sky-600 bg-sky-50 dark:bg-sky-950/50' },
    { label: 'Low Stock Alerts', value: data.lowStockCount, icon: AlertTriangle, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/50' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
        <span className="text-xs text-slate-500">Total active/inactive SKUs: {data.totalProducts}</span>
      </div>

      {/* KPI Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(({ label, value, icon: Icon, color }) => (
          <div
            key={label}
            className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-center justify-between"
          >
            <div>
              <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</div>
              <div className="text-2xl font-extrabold mt-1">{value}</div>
            </div>
            <div className={`p-3 rounded-2xl ${color}`}>
              <Icon className="w-6 h-6" />
            </div>
          </div>
        ))}
      </div>

      {/* Sales Chart */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <h2 className="font-bold mb-4">Revenue Trend (Last 14 Days)</h2>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.salesChart || []}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip
                formatter={(val) => [formatINR(val), 'Revenue']}
                contentStyle={{ borderRadius: 12, border: 'none', boxShadow: '0 8px 24px rgba(0,0,0,0.12)' }}
              />
              <Area type="monotone" dataKey="revenue" stroke="#4f46e5" strokeWidth={2.5} fillOpacity={1} fill="url(#revGrad)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Low Stock + Recent Orders */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-500" />
              Low-Stock Products (≤ 10)
            </h2>
            <Link to="/admin/products" className="text-xs font-semibold text-brand-600 hover:underline">
              Manage Products
            </Link>
          </div>
          {data.lowStockProducts?.length === 0 ? (
            <p className="text-sm text-slate-500">All active products have healthy stock levels.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.lowStockProducts.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-semibold">{p.name}</div>
                    <div className="text-xs text-slate-400">SKU: {p.sku}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    {p.stock} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-brand-600 hover:underline">
              View All
            </Link>
          </div>
          {data.recentOrders?.length === 0 ? (
            <p className="text-sm text-slate-500">No orders placed yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentOrders.map((ord) => (
                <div key={ord.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-semibold">{ord.orderNumber}</div>
                    <div className="text-xs text-slate-400">
                      {ord.customerName} • {formatDateTime(ord.createdAt)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-bold">{formatINR(ord.totalAmount)}</div>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${ORDER_STATUS_STYLES[ord.status] || ''}`}>
                      {ord.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
