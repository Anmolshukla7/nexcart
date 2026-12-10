import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  Printer,
  XCircle,
} from 'lucide-react';
import { orderApi, paymentApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import { useCart } from '../context/CartContext';
import {
  FALLBACK_IMAGE,
  formatDateTime,
  formatINR,
  ORDER_STATUS_STYLES,
  resolveImageUrl,
} from '../utils/formatters';
import { loadRazorpayScript } from '../utils/razorpay';

const TRACKING_STEPS = ['PAID', 'PROCESSING', 'SHIPPED', 'DELIVERED'];

export default function OrderDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { refreshCart } = useCart();
  const [retrying, setRetrying] = useState(false);

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: () => orderApi.getOrder(id),
  });

  const cancelMutation = useMutation({
    mutationFn: () => orderApi.cancelOrder(id),
    onSuccess: (updated) => {
      queryClient.setQueryData(['order', id], updated);
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      toast.success('Order cancelled');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleRetryPayment = async () => {
    setRetrying(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Failed to load Razorpay Checkout');
        setRetrying(false);
        return;
      }
      const orderData = await paymentApi.createOrder({ orderId: Number(id) });
      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountInPaise,
        currency: orderData.currency,
        name: 'NexCart',
        description: `Retry Order ${orderData.orderNumber}`,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: orderData.prefillName,
          email: orderData.prefillEmail,
          contact: orderData.prefillPhone || '',
        },
        theme: { color: '#4f46e5' },
        handler: async (resp) => {
          try {
            const verified = await paymentApi.verifyPayment({
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            queryClient.setQueryData(['order', id], verified);
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            refreshCart();
            toast.success('Payment verified! Order is now paid.');
          } catch (err) {
            toast.error(getErrorMessage(err));
          } finally {
            setRetrying(false);
          }
        },
        modal: { ondismiss: () => setRetrying(false) },
      });
      rzp.on('payment.failed', async (resp) => {
        try {
          await paymentApi.recordFailure({
            razorpayOrderId: orderData.razorpayOrderId,
            reason: resp?.error?.description || 'Payment failed',
          });
          queryClient.invalidateQueries({ queryKey: ['order', id] });
        } catch {
          // ignore
        }
        toast.error(resp?.error?.description || 'Payment failed');
        setRetrying(false);
      });
      rzp.open();
    } catch (err) {
      toast.error(getErrorMessage(err));
      setRetrying(false);
    }
  };

  const handleDownloadInvoice = () => {
    if (!order) return;
    const rows = order.items
      .map(
        (i) =>
          `<tr>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0">${i.productName} (${i.productSku})</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:center">${i.quantity}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right">INR ${Number(i.effectivePrice).toFixed(2)}</td>
            <td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right">INR ${Number(i.lineTotal).toFixed(2)}</td>
          </tr>`
      )
      .join('');

    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${order.orderNumber}</title></head>
      <body style="font-family:Arial,sans-serif;max-width:760px;margin:40px auto;color:#0f172a">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #4f46e5;padding-bottom:16px">
          <div><h1 style="margin:0;color:#4f46e5">NexCart</h1><p style="margin:4px 0;color:#64748b">Tax Invoice</p></div>
          <div style="text-align:right"><strong>Order #${order.orderNumber}</strong><br><small>${formatDateTime(order.createdAt)}</small><br><small>Status: ${order.status}</small></div>
        </div>
        <div style="margin:20px 0">
          <strong>Billed &amp; Shipped To:</strong><br>
          ${order.shippingFullName} (${order.shippingPhone})<br>
          ${order.shippingStreetLine1}${order.shippingStreetLine2 ? ', ' + order.shippingStreetLine2 : ''}<br>
          ${order.shippingCity}, ${order.shippingState} - ${order.shippingPostalCode}, ${order.shippingCountry}
        </div>
        <table style="width:100%;border-collapse:collapse;margin:20px 0">
          <thead><tr style="background:#f8fafc">
            <th style="padding:8px;text-align:left">Item</th>
            <th style="padding:8px;text-align:center">Qty</th>
            <th style="padding:8px;text-align:right">Unit Price</th>
            <th style="padding:8px;text-align:right">Total</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <div style="text-align:right;line-height:1.8">
          Subtotal: INR ${Number(order.subtotal).toFixed(2)}<br>
          Shipping: INR ${Number(order.shippingFee).toFixed(2)}<br>
          <strong style="font-size:18px">Grand Total: INR ${Number(order.totalAmount).toFixed(2)}</strong>
        </div>
      </body></html>`;

    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NexCart-Invoice-${order.orderNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 animate-pulse space-y-4">
        <div className="h-8 w-52 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-48 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h2 className="text-2xl font-bold">Order not found</h2>
      </div>
    );
  }

  const canCancel = ['PENDING', 'PLACED', 'PAID', 'PROCESSING'].includes(order.status);
  const canRetry = ['PENDING', 'FAILED'].includes(order.status);
  const stepIndex = TRACKING_STEPS.indexOf(order.status === 'PLACED' ? 'PAID' : order.status);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <Link to="/orders" className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-600">
          <ArrowLeft className="w-4 h-4" />
          Back to Orders
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Printer className="w-4 h-4" />
            Print Invoice
          </button>
          <button
            type="button"
            onClick={handleDownloadInvoice}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4" />
            Download Invoice
          </button>
          {canRetry && (
            <button
              type="button"
              disabled={retrying}
              onClick={handleRetryPayment}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700"
            >
              <CreditCard className="w-4 h-4" />
              {retrying ? 'Opening...' : 'Retry Payment'}
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              disabled={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 text-white hover:bg-rose-700"
            >
              <XCircle className="w-4 h-4" />
              Cancel Order
            </button>
          )}
        </div>
      </div>

      {/* Header + Tracking */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h1 className="text-2xl font-bold">Order {order.orderNumber}</h1>
            <p className="text-xs text-slate-500 mt-1">Placed on {formatDateTime(order.createdAt)}</p>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold ${ORDER_STATUS_STYLES[order.status] || ''}`}>
            {order.status}
          </span>
        </div>

        {stepIndex >= 0 ? (
          <div className="grid grid-cols-4 gap-2">
            {TRACKING_STEPS.map((st, idx) => {
              const done = idx <= stepIndex;
              return (
                <div key={st} className="space-y-1.5">
                  <div className={`h-2 rounded-full ${done ? 'bg-brand-600' : 'bg-slate-200 dark:bg-slate-800'}`} />
                  <div className={`flex items-center gap-1 text-xs font-semibold ${done ? 'text-brand-600 dark:text-brand-400' : 'text-slate-400'}`}>
                    {done && <CheckCircle2 className="w-3.5 h-3.5" />}
                    {st}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs text-slate-600 dark:text-slate-300">
            Current Order Status: <strong>{order.status}</strong>
            {order.payment?.failureReason ? ` — ${order.payment.failureReason}` : ''}
          </div>
        )}
      </div>

      {/* Items + Shipping & Payment */}
      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="font-bold">Items ({order.items?.length || 0})</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {order.items?.map((item) => (
              <div key={item.id} className="py-3 flex items-center gap-4">
                <img
                  src={resolveImageUrl(item.productImageUrl)}
                  alt={item.productName}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="w-16 h-16 rounded-xl object-cover bg-slate-100 dark:bg-slate-800"
                />
                <div className="flex-1 min-w-0">
                  <Link
                    to={item.productId ? `/products/${item.productId}` : '#'}
                    className="font-semibold text-sm hover:text-brand-600 line-clamp-1"
                  >
                    {item.productName}
                  </Link>
                  <div className="text-xs text-slate-400">
                    SKU: {item.productSku} • Qty: {item.quantity} × {formatINR(item.effectivePrice)}
                  </div>
                </div>
                <div className="font-bold text-sm">{formatINR(item.lineTotal)}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-sm">
            <h3 className="font-bold mb-2">Shipping Address</h3>
            <div className="font-semibold">{order.shippingFullName}</div>
            <div className="text-slate-500 text-xs">{order.shippingPhone}</div>
            <div className="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">
              {order.shippingStreetLine1}
              {order.shippingStreetLine2 ? `, ${order.shippingStreetLine2}` : ''}
              <br />
              {order.shippingCity}, {order.shippingState} - {order.shippingPostalCode}
              <br />
              {order.shippingCountry}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2 text-sm">
            <h3 className="font-bold mb-2">Payment Summary</h3>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Subtotal</span>
              <span>{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-500">Shipping</span>
              <span>{Number(order.shippingFee) === 0 ? 'FREE' : formatINR(order.shippingFee)}</span>
            </div>
            <div className="flex justify-between font-bold pt-2 border-t border-slate-100 dark:border-slate-800">
              <span>Total</span>
              <span>{formatINR(order.totalAmount)}</span>
            </div>
            {order.payment && (
              <div className="pt-2 text-[11px] text-slate-400 space-y-0.5 break-all">
                <div>Payment Status: {order.payment.status}</div>
                {order.payment.razorpayPaymentId && <div>Payment ID: {order.payment.razorpayPaymentId}</div>}
                {order.payment.razorpayRefundId && <div>Refund ID: {order.payment.razorpayRefundId}</div>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
