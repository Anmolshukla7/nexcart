import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { CheckCircle2, Heart, Minus, Plus, ShieldCheck, ShoppingCart, Star, Truck } from 'lucide-react';
import { catalogApi, reviewApi, wishlistApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { FALLBACK_IMAGE, formatDate, formatINR, resolveImageUrl } from '../utils/formatters';
import Pagination from '../components/Pagination';

const reviewSchema = z.object({
  rating: z.coerce.number().min(1).max(5),
  title: z.string().max(150).optional(),
  comment: z.string().min(5, 'Review must be at least 5 characters').max(2000),
});

export default function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { isAuthenticated } = useAuth();
  const { addToCart } = useCart();

  const [selectedImage, setSelectedImage] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [reviewPage, setReviewPage] = useState(0);

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['product', id],
    queryFn: () => catalogApi.getProduct(id),
  });

  useEffect(() => {
    setSelectedImage(0);
    setQuantity(1);
  }, [id]);

  const { data: reviewsData } = useQuery({
    queryKey: ['product-reviews', id, reviewPage],
    queryFn: () => reviewApi.getReviews(id, { page: reviewPage, size: 5 }),
    enabled: Boolean(product),
  });

  const { data: eligibility } = useQuery({
    queryKey: ['review-eligibility', id],
    queryFn: () => reviewApi.checkEligibility(id),
    enabled: isAuthenticated && Boolean(product),
  });

  const { data: wishlist = [] } = useQuery({
    queryKey: ['wishlist'],
    queryFn: wishlistApi.getWishlist,
    enabled: isAuthenticated,
  });

  const inWishlist = wishlist.some((w) => String(w.product.id) === String(id));

  const wishlistMutation = useMutation({
    mutationFn: () => (inWishlist ? wishlistApi.remove(id) : wishlistApi.add(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      toast.success(inWishlist ? 'Removed from wishlist' : 'Saved to wishlist');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(reviewSchema),
    defaultValues: { rating: 5, title: '', comment: '' },
  });

  const onReviewSubmit = async (values) => {
    try {
      await reviewApi.addReview(id, values);
      toast.success('Thank you for your review!');
      reset();
      queryClient.invalidateQueries({ queryKey: ['product', id] });
      queryClient.invalidateQueries({ queryKey: ['product-reviews', id] });
      queryClient.invalidateQueries({ queryKey: ['review-eligibility', id] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 grid md:grid-cols-2 gap-10 animate-pulse">
        <div className="aspect-square rounded-3xl bg-slate-200 dark:bg-slate-800" />
        <div className="space-y-4">
          <div className="h-8 w-2/3 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-6 w-1/3 bg-slate-200 dark:bg-slate-800 rounded" />
          <div className="h-32 w-full bg-slate-200 dark:bg-slate-800 rounded" />
        </div>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h2 className="text-2xl font-bold">Product not found</h2>
        <Link to="/products" className="mt-4 inline-block px-5 py-2.5 rounded-xl bg-brand-600 text-white font-semibold">
          Browse Catalog
        </Link>
      </div>
    );
  }

  const gallery = product.images?.length
    ? product.images
    : [{ id: 0, imageUrl: product.primaryImageUrl }];
  const activeUrl = resolveImageUrl(gallery[selectedImage]?.imageUrl);
  const hasDiscount = Number(product.discountPercent) > 0;
  const outOfStock = product.stock <= 0;

  const handleAdd = async () => {
    if (!isAuthenticated) {
      toast.error('Please sign in to add items to cart');
      navigate('/login');
      return;
    }
    await addToCart({ productId: product.id, quantity });
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-16">
      <div className="grid lg:grid-cols-2 gap-10">
        {/* Image Gallery */}
        <div className="space-y-4">
          <div className="aspect-square rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <img
              src={activeUrl}
              alt={product.name}
              onError={(e) => {
                e.currentTarget.src = FALLBACK_IMAGE;
              }}
              className="w-full h-full object-cover"
            />
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-3 overflow-x-auto pb-2">
              {gallery.map((img, idx) => (
                <button
                  key={img.id ?? idx}
                  type="button"
                  onClick={() => setSelectedImage(idx)}
                  className={`w-20 h-20 rounded-2xl overflow-hidden border-2 shrink-0 transition ${
                    selectedImage === idx
                      ? 'border-brand-600 shadow'
                      : 'border-slate-200 dark:border-slate-800 opacity-70 hover:opacity-100'
                  }`}
                >
                  <img
                    src={resolveImageUrl(img.imageUrl)}
                    alt={`${product.name} ${idx + 1}`}
                    onError={(e) => {
                      e.currentTarget.src = FALLBACK_IMAGE;
                    }}
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="space-y-6">
          <div>
            <div className="flex items-center gap-3 text-sm">
              <Link
                to={`/products?categoryId=${product.categoryId}`}
                className="font-semibold text-brand-600 dark:text-brand-400 hover:underline"
              >
                {product.categoryName}
              </Link>
              {product.brand && <span className="text-slate-400">• {product.brand}</span>}
              <span className="text-xs text-slate-400">SKU: {product.sku}</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold mt-2">{product.name}</h1>

            <div className="flex items-center gap-4 mt-3">
              <div className="inline-flex items-center gap-1.5 text-sm font-medium">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>{Number(product.averageRating || 0).toFixed(1)}</span>
                <span className="text-slate-400">({product.reviewCount} reviews)</span>
              </div>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                  outOfStock
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                    : product.stock <= 10
                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                }`}
              >
                {outOfStock ? 'Out of Stock' : product.stock <= 10 ? `Only ${product.stock} left` : 'In Stock'}
              </span>
            </div>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
              {formatINR(product.effectivePrice)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-lg text-slate-400 line-through">{formatINR(product.price)}</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300">
                  Save {Number(product.discountPercent).toFixed(0)}%
                </span>
              </>
            )}
          </div>

          <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
            {product.description}
          </p>

          {/* Quantity + Actions */}
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <div className="inline-flex items-center border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-900">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="p-3 disabled:opacity-40"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center font-semibold">{quantity}</span>
              <button
                type="button"
                disabled={outOfStock || quantity >= product.stock}
                onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                className="p-3 disabled:opacity-40"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={handleAdd}
              className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-2xl font-semibold bg-brand-600 hover:bg-brand-700 text-white disabled:bg-slate-300 dark:disabled:bg-slate-700 transition shadow-sm"
            >
              <ShoppingCart className="w-5 h-5" />
              {outOfStock ? 'Out of Stock' : 'Add to Cart'}
            </button>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  toast.error('Sign in to manage wishlist');
                  navigate('/login');
                  return;
                }
                wishlistMutation.mutate();
              }}
              className={`p-3.5 rounded-2xl border transition ${
                inWishlist
                  ? 'border-rose-300 bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:border-rose-800'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              aria-label="Toggle wishlist"
            >
              <Heart className={`w-5 h-5 ${inWishlist ? 'fill-current' : ''}`} />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-brand-600" />
              Free delivery on orders above ₹999
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-brand-600" />
              100% Authentic & Razorpay Protected
            </div>
          </div>
        </div>
      </div>

      {/* Ratings & Reviews */}
      <section className="border-t border-slate-200 dark:border-slate-800 pt-12 grid lg:grid-cols-3 gap-10">
        <div className="lg:col-span-1 space-y-4">
          <h2 className="text-2xl font-bold">Customer Reviews</h2>
          <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <div className="text-4xl font-extrabold">{Number(product.averageRating || 0).toFixed(1)}</div>
            <div className="text-sm text-slate-500 mt-1">Based on {product.reviewCount} verified reviews</div>
          </div>

          {isAuthenticated && eligibility?.canReview && (
            <form
              onSubmit={handleSubmit(onReviewSubmit)}
              className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3"
            >
              <h3 className="font-semibold">Write a Review</h3>
              <div>
                <label className="block text-xs font-medium mb-1">Rating</label>
                <select
                  {...register('rating')}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                >
                  <option value={5}>5 Stars — Excellent</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Average</option>
                  <option value={2}>2 Stars — Below Average</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Title</label>
                <input
                  type="text"
                  {...register('title')}
                  placeholder="Summary of your experience"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Review</label>
                <textarea
                  rows={3}
                  {...register('comment')}
                  placeholder="What did you like or dislike?"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
                />
                {errors.comment && <p className="mt-1 text-xs text-rose-500">{errors.comment.message}</p>}
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 rounded-xl font-semibold text-sm bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {isSubmitting ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          )}

          {isAuthenticated && eligibility && !eligibility.canReview && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {eligibility.alreadyReviewed
                ? 'You have already submitted a review for this product.'
                : 'Only customers who have purchased this product can leave a review.'}
            </p>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {reviewsData?.content?.length === 0 ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-slate-500">
              No reviews yet for this product.
            </div>
          ) : (
            reviewsData?.content?.map((rev) => (
              <div
                key={rev.id}
                className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm">{rev.userName}</span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified Buyer
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-slate-400">{formatDate(rev.createdAt)}</span>
                </div>
                <div className="flex items-center gap-1 text-amber-400">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      className={`w-4 h-4 ${i < rev.rating ? 'fill-current' : 'text-slate-300 dark:text-slate-700'}`}
                    />
                  ))}
                </div>
                {rev.title && <div className="font-semibold text-sm">{rev.title}</div>}
                <p className="text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
              </div>
            ))
          )}

          {reviewsData && (
            <Pagination
              page={reviewsData.page}
              totalPages={reviewsData.totalPages}
              onPageChange={setReviewPage}
            />
          )}
        </div>
      </section>
    </div>
  );
}
