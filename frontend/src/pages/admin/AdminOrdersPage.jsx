import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Eye, RefreshCcw, Search, X } from 'lucide-react';
import { adminApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { formatDateTime, formatINR, ORDER_STATUS_STYLES } from '../../utils/formatters';
import Pagination from '../../components/Pagination';
import { TableSkeleton } from '../../components/Skeletons';

const ALL_STATUSES = [
  'PLACED',
  'PAID',
  'PROCESSING',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
  'REFUNDED',
];

export default function AdminOrdersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'orders', { search, statusFilter, page }],
    queryFn: () =>
      adminApi.getOrders({
        search,
        ...(statusFilter ? { status: statusFilter } : {}),
        page,
        size: 10,
      }),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => adminApi.updateOrderStatus(id, status),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      if (selectedOrder?.id === updated.id) setSelectedOrder(updated);
      toast.success(`Order updated to ${updated.status}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const refundMutation = useMutation({
    mutationFn: ({ id, reason }) => adminApi.refundOrder(id, reason),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      setSelectedOrder(updated);
      toast.success('Razorpay refund processed');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Orders Management</h1>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Search order #, customer, email..."
              className="w-full pl-9 pr-4 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(0);
            }}
            className="px-3.5 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          >
            <option value="">All Statuses</option>
            {['PENDING', ...ALL_STATUSES, 'FAILED'].map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 pr-4">Order #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data?.content?.map((ord) => (
                  <tr key={ord.id}>
                    <td className="py-3 pr-4 font-semibold">{ord.orderNumber}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium">{ord.customerName}</div>
                      <div className="text-xs text-slate-400">{ord.customerEmail}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">{formatDateTime(ord.createdAt)}</td>
                    <td className="py-3 px-4 font-bold">{formatINR(ord.totalAmount)}</td>
                    <td className="py-3 px-4">
                      <select
                        value={ord.status}
                        onChange={(e) => statusMutation.mutate({ id: ord.id, status: e.target.value })}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold border-0 cursor-pointer ${ORDER_STATUS_STYLES[ord.status] || ''}`}
                      >
                        {!ALL_STATUSES.includes(ord.status) && <option value={ord.status}>{ord.status}</option>}
                        {ALL_STATUSES.map((st) => (
                          <option key={st} value={st} className="bg-white text-slate-900">
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 pl-4 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(ord)}
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                        title="View Order Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />}
      </div>

      {/* Order Detail & Refund Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Order {selectedOrder.orderNumber}</h2>
                <p className="text-xs text-slate-400">{formatDateTime(selectedOrder.createdAt)}</p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 text-xs space-y-1">
              <div className="font-semibold text-sm">{selectedOrder.shippingFullName}</div>
              <div>{selectedOrder.shippingPhone} • {selectedOrder.customerEmail}</div>
              <div>
                {selectedOrder.shippingStreetLine1}, {selectedOrder.shippingCity}, {selectedOrder.shippingState} - {selectedOrder.shippingPostalCode}
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {selectedOrder.items?.map((item) => (
                <div key={item.id} className="py-2 flex justify-between">
                  <div>
                    <div className="font-medium">{item.productName}</div>
                    <div className="text-xs text-slate-400">Qty: {item.quantity} × {formatINR(item.effectivePrice)}</div>
                  </div>
                  <div className="font-semibold">{formatINR(item.lineTotal)}</div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-xs text-slate-400">Payment: {selectedOrder.payment?.status || 'N/A'}</div>
                <div className="text-lg font-bold">Total: {formatINR(selectedOrder.totalAmount)}</div>
              </div>
              {selectedOrder.payment?.status === 'CAPTURED' && selectedOrder.status !== 'REFUNDED' && (
                <button
                  type="button"
                  disabled={refundMutation.isPending}
                  onClick={() => {
                    if (window.confirm('Initiate full Razorpay refund for this order?')) {
                      refundMutation.mutate({ id: selectedOrder.id, reason: 'Admin initiated refund' });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
                >
                  <RefreshCcw className="w-3.5 h-3.5" />
                  {refundMutation.isPending ? 'Refunding...' : 'Refund via Razorpay'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
