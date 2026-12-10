import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingCart, Star } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { wishlistApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import { FALLBACK_IMAGE, formatINR, resolveImageUrl } from '../utils/formatters';

export default function ProductCard({ product, wishlistIds = new Set() }) {
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const inWishlist = wishlistIds.has(product.id);
  const hasDiscount = Number(product.discountPercent) > 0;
  const outOfStock = product.stock <= 0;

  const wishlistMutation = useMutation({
    mutationFn: () => (inWishlist ? wishlistApi.remove(product.id) : wishlistApi.add(product.id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      toast.success(inWishlist ? 'Removed from wishlist' : 'Saved to wishlist');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleAddToCart = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error('Please sign in to add items to your cart');
      navigate('/login');
      return;
    }
    await addToCart({ productId: product.id, quantity: 1 });
  };

  const handleWishlist = (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      toast.error('Please sign in to save items to your wishlist');
      navigate('/login');
      return;
    }
    wishlistMutation.mutate();
  };

  return (
    <Link
      to={`/products/${product.id}`}
      className="group flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden hover:shadow-lg hover:border-brand-300 dark:hover:border-brand-700 transition-all duration-200"
    >
      <div className="relative aspect-square bg-slate-100 dark:bg-slate-800 overflow-hidden">
        <img
          src={resolveImageUrl(product.primaryImageUrl)}
          alt={product.name}
          onError={(e) => {
            e.currentTarget.src = FALLBACK_IMAGE;
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {hasDiscount && (
          <span className="absolute top-3 left-3 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-600 text-white shadow">
            -{Number(product.discountPercent).toFixed(0)}%
          </span>
        )}
        {outOfStock && (
          <span className="absolute inset-x-0 bottom-0 py-1.5 text-center text-xs font-semibold bg-slate-900/80 text-white">
            Out of Stock
          </span>
        )}
        <button
          type="button"
          onClick={handleWishlist}
          aria-label="Toggle wishlist"
          className={`absolute top-3 right-3 p-2 rounded-full backdrop-blur-md transition ${
            inWishlist
              ? 'bg-rose-500 text-white shadow'
              : 'bg-white/80 dark:bg-slate-900/80 text-slate-600 dark:text-slate-300 hover:text-rose-500'
          }`}
        >
          <Heart className={`w-4 h-4 ${inWishlist ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-4">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate font-medium text-brand-600 dark:text-brand-400">
            {product.categoryName || 'General'}
          </span>
          {product.reviewCount > 0 && (
            <span className="inline-flex items-center gap-1 font-medium text-amber-500">
              <Star className="w-3.5 h-3.5 fill-current" />
              {Number(product.averageRating).toFixed(1)} ({product.reviewCount})
            </span>
          )}
        </div>

        <h3 className="mt-1.5 font-semibold text-slate-900 dark:text-white line-clamp-2 group-hover:text-brand-600 dark:group-hover:text-brand-400 transition">
          {product.name}
        </h3>

        <div className="mt-auto pt-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-lg font-bold text-slate-900 dark:text-white">
              {formatINR(product.effectivePrice)}
            </div>
            {hasDiscount && (
              <div className="text-xs text-slate-400 line-through">
                {formatINR(product.price)}
              </div>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAddToCart}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white hover:bg-brand-700 disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:cursor-not-allowed transition"
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            Add
          </button>
        </div>
      </div>
    </Link>
  );
}
