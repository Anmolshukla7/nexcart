import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Package } from 'lucide-react';
import { orderApi } from '../api/services';
import { formatDateTime, formatINR, ORDER_STATUS_STYLES } from '../utils/formatters';
import Pagination from '../components/Pagination';

export default function OrdersPage() {
  const [page, setPage] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ['orders', page],
    queryFn: () => orderApi.getMyOrders({ page, size: 10 }),
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-bold mb-8">My Orders</h1>

      {isLoading ? (
        <div className="space-y-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : data?.content?.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center space-y-3">
          <Package className="w-12 h-12 mx-auto text-slate-400" />
          <h2 className="text-xl font-semibold">No orders yet</h2>
          <p className="text-sm text-slate-500">Once you place an order, you can track and manage it here.</p>
          <Link
            to="/products"
            className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
          >
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {data?.content?.map((order) => (
            <Link
              key={order.id}
              to={`/orders/${order.id}`}
              className="block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-brand-300 dark:hover:border-brand-700 transition"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold">{order.orderNumber}</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${ORDER_STATUS_STYLES[order.status] || ''}`}>
                      {order.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Placed on {formatDateTime(order.createdAt)} • {order.items?.length || 0} item(s)
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-lg font-bold">{formatINR(order.totalAmount)}</div>
                    {(order.status === 'PENDING' || order.status === 'FAILED') && (
                      <div className="text-xs text-amber-600 font-medium">Payment pending — retry</div>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </div>
              </div>
            </Link>
          ))}

          {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
        </div>
      )}
    </div>
  );
}
