import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { FALLBACK_IMAGE, formatINR, resolveImageUrl } from '../utils/formatters';

export default function CartPage() {
  const { isAuthenticated } = useAuth();
  const { cart, isLoading, isUpdating, updateQuantity, removeFromCart } = useCart();
  const navigate = useNavigate();

  if (!isAuthenticated) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingBag className="w-14 h-14 mx-auto text-brand-600" />
        <h1 className="text-2xl font-bold">Sign in to view your cart</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Your cart items are synced securely with your NexCart account.
        </p>
        <Link
          to="/login"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-600 text-white font-semibold"
        >
          Sign In
        </Link>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 animate-pulse space-y-4">
        <div className="h-8 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-40 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
      </div>
    );
  }

  if (!cart.items || cart.items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <ShoppingBag className="w-14 h-14 mx-auto text-slate-400" />
        <h1 className="text-2xl font-bold">Your cart is empty</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Add products to your cart to proceed to checkout.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-brand-600 text-white font-semibold"
        >
          Browse Products
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-bold mb-8">Shopping Cart ({cart.totalItems})</h1>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          {cart.items.map((item) => (
            <div
              key={item.id}
              className="flex gap-4 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <Link
                to={`/products/${item.productId}`}
                className="w-24 h-24 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0"
              >
                <img
                  src={resolveImageUrl(item.productImageUrl)}
                  alt={item.productName}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="w-full h-full object-cover"
                />
              </Link>

              <div className="flex-1 flex flex-col justify-between min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      to={`/products/${item.productId}`}
                      className="font-semibold hover:text-brand-600 line-clamp-1"
                    >
                      {item.productName}
                    </Link>
                    <div className="flex items-center gap-2 mt-1 text-sm">
                      <span className="font-bold">{formatINR(item.effectivePrice)}</span>
                      {Number(item.discountPercent) > 0 && (
                        <span className="text-xs text-slate-400 line-through">
                          {formatINR(item.unitPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={isUpdating}
                    onClick={() => removeFromCart(item.productId)}
                    className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    aria-label="Remove item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between mt-3">
                  <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-xl">
                    <button
                      type="button"
                      disabled={isUpdating || item.quantity <= 1}
                      onClick={() =>
                        updateQuantity({ productId: item.productId, quantity: item.quantity - 1 })
                      }
                      className="p-2 disabled:opacity-40"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold">{item.quantity}</span>
                    <button
                      type="button"
                      disabled={isUpdating || item.quantity >= item.stock}
                      onClick={() =>
                        updateQuantity({ productId: item.productId, quantity: item.quantity + 1 })
                      }
                      className="p-2 disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="font-bold">{formatINR(item.lineTotal)}</div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 sticky top-24">
            <h2 className="text-lg font-bold">Price Summary</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Subtotal</span>
                <span className="font-medium">{formatINR(cart.subtotal)}</span>
              </div>
              {Number(cart.discountSavings) > 0 && (
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                  <span>Discount Savings</span>
                  <span>-{formatINR(cart.discountSavings)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Shipping</span>
                <span className="font-medium">
                  {Number(cart.shippingFee) === 0 ? (
                    <span className="text-emerald-600 dark:text-emerald-400">FREE</span>
                  ) : (
                    formatINR(cart.shippingFee)
                  )}
                </span>
              </div>
              {Number(cart.shippingFee) > 0 && (
                <p className="text-xs text-slate-400">
                  Add {formatINR(Number(cart.freeShippingThreshold) - Number(cart.subtotal))} more for free shipping.
                </p>
              )}
              <div className="border-t border-slate-200 dark:border-slate-800 pt-3 flex justify-between text-base font-bold">
                <span>Total Amount</span>
                <span>{formatINR(cart.totalAmount)}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 rounded-xl font-semibold bg-brand-600 hover:bg-brand-700 text-white inline-flex items-center justify-center gap-2 shadow-sm transition"
            >
              Proceed to Checkout
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
