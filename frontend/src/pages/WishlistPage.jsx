import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Heart, ShoppingCart, Trash2 } from 'lucide-react';
import { wishlistApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import { useCart } from '../context/CartContext';
import { FALLBACK_IMAGE, formatINR, resolveImageUrl } from '../utils/formatters';

export default function WishlistPage() {
  const queryClient = useQueryClient();
  const { refreshCart } = useCart();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['wishlist'],
    queryFn: wishlistApi.getWishlist,
  });

  const removeMutation = useMutation({
    mutationFn: (productId) => wishlistApi.remove(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      toast.success('Removed from wishlist');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const moveMutation = useMutation({
    mutationFn: (productId) => wishlistApi.moveToCart(productId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      refreshCart();
      toast.success('Moved to cart');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <h1 className="text-3xl font-bold mb-8">My Wishlist</h1>

      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-16 text-center space-y-3">
          <Heart className="w-12 h-12 mx-auto text-slate-400" />
          <h2 className="text-xl font-semibold">Your wishlist is empty</h2>
          <p className="text-sm text-slate-500">Save your favorite products to buy them later.</p>
          <Link
            to="/products"
            className="inline-block mt-2 px-5 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-semibold"
          >
            Discover Products
          </Link>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map(({ id, product }) => (
            <div
              key={id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col"
            >
              <Link to={`/products/${product.id}`} className="aspect-square bg-slate-100 dark:bg-slate-800">
                <img
                  src={resolveImageUrl(product.primaryImageUrl)}
                  alt={product.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="w-full h-full object-cover"
                />
              </Link>
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <Link to={`/products/${product.id}`} className="font-semibold line-clamp-1 hover:text-brand-600">
                    {product.name}
                  </Link>
                  <div className="text-lg font-bold mt-1">{formatINR(product.effectivePrice)}</div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={product.stock <= 0 || moveMutation.isPending}
                    onClick={() => moveMutation.mutate(product.id)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:bg-slate-300 dark:disabled:bg-slate-700"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    {product.stock <= 0 ? 'Out of Stock' : 'Move to Cart'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeMutation.mutate(product.id)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                    aria-label="Remove from wishlist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
