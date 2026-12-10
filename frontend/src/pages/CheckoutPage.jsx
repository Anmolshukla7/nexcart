import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { Check, CreditCard, MapPin, Plus, ShieldCheck } from 'lucide-react';
import { paymentApi, userApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import { useCart } from '../context/CartContext';
import { formatINR } from '../utils/formatters';
import { loadRazorpayScript } from '../utils/razorpay';

const addressSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  phone: z.string().min(6, 'Phone is required'),
  streetLine1: z.string().min(3, 'Street address is required'),
  streetLine2: z.string().optional(),
  city: z.string().min(2, 'City is required'),
  state: z.string().min(2, 'State is required'),
  postalCode: z.string().min(4, 'Postal code is required'),
  country: z.string().min(2, 'Country is required'),
  defaultAddress: z.boolean().optional(),
});

export default function CheckoutPage() {
  const { cart, refreshCart } = useCart();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedAddressId, setSelectedAddressId] = useState(null);
  const [showAddressForm, setShowAddressForm] = useState(false);
  const [paying, setPaying] = useState(false);

  const { data: addresses = [], isLoading: addrLoading } = useQuery({
    queryKey: ['addresses'],
    queryFn: userApi.getAddresses,
  });

  useEffect(() => {
    if (addresses.length > 0 && !selectedAddressId) {
      const def = addresses.find((a) => a.defaultAddress) || addresses[0];
      setSelectedAddressId(def.id);
    }
  }, [addresses, selectedAddressId]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: { country: 'India', defaultAddress: true },
  });

  const addAddressMutation = useMutation({
    mutationFn: userApi.addAddress,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setSelectedAddressId(created.id);
      setShowAddressForm(false);
      reset({ country: 'India', defaultAddress: false });
      toast.success('Address added');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handlePayWithRazorpay = async () => {
    if (!selectedAddressId) {
      toast.error('Please select or add a shipping address');
      return;
    }

    setPaying(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        toast.error('Could not load Razorpay Checkout. Check your internet connection.');
        setPaying(false);
        return;
      }

      const orderData = await paymentApi.createOrder({ addressId: selectedAddressId });

      const options = {
        key: orderData.keyId,
        amount: orderData.amountInPaise,
        currency: orderData.currency,
        name: 'NexCart',
        description: `Order ${orderData.orderNumber}`,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: orderData.prefillName,
          email: orderData.prefillEmail,
          contact: orderData.prefillPhone || '',
        },
        theme: { color: '#4f46e5' },
        handler: async (response) => {
          try {
            const verifiedOrder = await paymentApi.verifyPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            refreshCart();
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            toast.success('Payment successful! Order confirmed.');
            navigate(`/orders/${verifiedOrder.id}`);
          } catch (err) {
            toast.error(getErrorMessage(err, 'Payment verification failed'));
            navigate(`/orders/${orderData.orderId}`);
          } finally {
            setPaying(false);
          }
        },
        modal: {
          ondismiss: () => {
            setPaying(false);
            toast('Payment cancelled. You can retry from My Orders.', { icon: 'ℹ️' });
            navigate(`/orders/${orderData.orderId}`);
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', async (resp) => {
        try {
          await paymentApi.recordFailure({
            razorpayOrderId: orderData.razorpayOrderId,
            reason: resp?.error?.description || 'Payment failed',
          });
        } catch {
          // ignore
        }
        toast.error(resp?.error?.description || 'Payment failed. You can retry payment.');
        setPaying(false);
        navigate(`/orders/${orderData.orderId}`);
      });

      rzp.open();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to initiate payment'));
      setPaying(false);
    }
  };

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold">No items in cart to checkout</h1>
        <Link to="/products" className="inline-block px-6 py-3 rounded-xl bg-brand-600 text-white font-semibold">
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-bold mb-8">Checkout</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold flex items-center gap-2">
                <MapPin className="w-5 h-5 text-brand-600" />
                Shipping Address
              </h2>
              <button
                type="button"
                onClick={() => setShowAddressForm((s) => !s)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-50 dark:bg-brand-950/60 text-brand-600 hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" />
                {showAddressForm ? 'Cancel' : 'Add New Address'}
              </button>
            </div>

            {showAddressForm && (
              <form
                onSubmit={handleSubmit((vals) => addAddressMutation.mutate(vals))}
                className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                <div>
                  <input
                    {...register('fullName')}
                    placeholder="Full Name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                  {errors.fullName && <p className="text-xs text-rose-500 mt-1">{errors.fullName.message}</p>}
                </div>
                <div>
                  <input
                    {...register('phone')}
                    placeholder="Phone Number"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                  {errors.phone && <p className="text-xs text-rose-500 mt-1">{errors.phone.message}</p>}
                </div>
                <div className="sm:col-span-2">
                  <input
                    {...register('streetLine1')}
                    placeholder="House / Street / Area"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                  {errors.streetLine1 && <p className="text-xs text-rose-500 mt-1">{errors.streetLine1.message}</p>}
                </div>
                <div className="sm:col-span-2">
                  <input
                    {...register('streetLine2')}
                    placeholder="Landmark / Apartment (optional)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <input
                    {...register('city')}
                    placeholder="City"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <input
                    {...register('state')}
                    placeholder="State"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <input
                    {...register('postalCode')}
                    placeholder="Postal Code"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <input
                    {...register('country')}
                    placeholder="Country"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center justify-between pt-2">
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" {...register('defaultAddress')} />
                    Set as default address
                  </label>
                  <button
                    type="submit"
                    disabled={isSubmitting || addAddressMutation.isPending}
                    className="px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white"
                  >
                    Save Address
                  </button>
                </div>
              </form>
            )}

            {addrLoading ? (
              <div className="h-24 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse" />
            ) : addresses.length === 0 ? (
              <p className="text-sm text-slate-500">No saved addresses yet. Add one above to continue.</p>
            ) : (
              <div className="grid sm:grid-cols-2 gap-3">
                {addresses.map((addr) => {
                  const selected = selectedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`text-left p-4 rounded-2xl border-2 transition relative ${
                        selected
                          ? 'border-brand-600 bg-brand-50/40 dark:bg-brand-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                      }`}
                    >
                      {selected && (
                        <span className="absolute top-3 right-3 w-5 h-5 rounded-full bg-brand-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                      <div className="font-semibold text-sm">{addr.fullName}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{addr.phone}</div>
                      <div className="text-xs text-slate-600 dark:text-slate-300 mt-2">
                        {addr.streetLine1}
                        {addr.streetLine2 ? `, ${addr.streetLine2}` : ''}, {addr.city}, {addr.state} - {addr.postalCode}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 sticky top-24">
            <h2 className="text-lg font-bold">Order Summary</h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-60 overflow-y-auto">
              {cart.items.map((item) => (
                <div key={item.id} className="py-2.5 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{item.productName}</div>
                    <div className="text-xs text-slate-400">Qty: {item.quantity}</div>
                  </div>
                  <div className="font-semibold shrink-0">{formatINR(item.lineTotal)}</div>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Subtotal</span>
                <span>{formatINR(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Shipping</span>
                <span>{Number(cart.shippingFee) === 0 ? 'FREE' : formatINR(cart.shippingFee)}</span>
              </div>
              <div className="flex justify-between text-base font-bold pt-2 border-t border-slate-100 dark:border-slate-800">
                <span>Total Payable</span>
                <span>{formatINR(cart.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              disabled={paying || !selectedAddressId}
              onClick={handlePayWithRazorpay}
              className="w-full py-3.5 rounded-xl font-semibold bg-brand-600 hover:bg-brand-700 text-white disabled:opacity-60 inline-flex items-center justify-center gap-2 shadow-sm transition"
            >
              <CreditCard className="w-4 h-4" />
              {paying ? 'Opening Razorpay...' : `Pay ${formatINR(cart.totalAmount)} with Razorpay`}
            </button>

            <p className="text-[11px] text-center text-slate-400 flex items-center justify-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              Final total is verified server-side before Razorpay order creation
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
