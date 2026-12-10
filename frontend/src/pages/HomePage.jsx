import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, ShieldCheck, Sparkles, Truck, Zap } from 'lucide-react';
import { catalogApi, wishlistApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';
import { ProductCardSkeleton } from '../components/Skeletons';
import { FALLBACK_IMAGE, resolveImageUrl } from '../utils/formatters';

export default function HomePage() {
  const { isAuthenticated } = useAuth();

  const { data: categories = [], isLoading: catLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const { data: featured = [], isLoading: featLoading } = useQuery({
    queryKey: ['products', 'featured'],
    queryFn: catalogApi.getFeatured,
  });

  const { data: newArrivals = [], isLoading: newLoading } = useQuery({
    queryKey: ['products', 'new-arrivals'],
    queryFn: catalogApi.getNewArrivals,
  });

  const { data: wishlist = [] } = useQuery({
    queryKey: ['wishlist'],
    queryFn: wishlistApi.getWishlist,
    enabled: isAuthenticated,
  });

  const wishlistIds = new Set(wishlist.map((w) => w.product.id));

  return (
    <div className="space-y-16 pb-12">
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-brand-950 to-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-24 grid lg:grid-cols-2 gap-10 items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-brand-500/20 text-brand-200 border border-brand-400/30">
              <Sparkles className="w-3.5 h-3.5" />
              Season Drop • Up to 20% Off Flagship Gear
            </span>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-tight">
              Elevate Everyday Living with <span className="text-brand-400">NexCart</span>
            </h1>
            <p className="text-slate-300 text-lg max-w-xl">
              Discover precision electronics, minimalist wardrobe staples, and architectural home essentials — backed by instant Razorpay checkout and real-time tracking.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl font-semibold bg-brand-600 hover:bg-brand-500 text-white shadow-lg shadow-brand-600/30 transition"
              >
                Shop Collection
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/products?sortBy=rating"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl font-semibold bg-white/10 hover:bg-white/20 text-white border border-white/15 transition"
              >
                Top Rated
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-3xl overflow-hidden bg-white/5 border border-white/10 aspect-[4/5]">
              <img
                src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80"
                alt="Flagship Audio"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="rounded-3xl overflow-hidden bg-white/5 border border-white/10 aspect-[4/5] translate-y-6">
              <img
                src="https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80"
                alt="Smart Wearable"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Value Props */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            { icon: Truck, title: 'Free Express Shipping', desc: 'Complimentary delivery on all orders above ₹999' },
            { icon: ShieldCheck, title: 'Verified Razorpay Payments', desc: '256-bit HMAC secured UPI, Cards & NetBanking' },
            { icon: Zap, title: 'Instant Order Tracking', desc: 'Live fulfillment updates & printable GST invoices' },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="flex items-start gap-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <div className="p-3 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600">
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-sm">{title}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Categories */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">Shop by Category</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Browse curated departments</p>
          </div>
          <Link to="/products" className="text-sm font-semibold text-brand-600 hover:underline inline-flex items-center gap-1">
            View all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {catLoading ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/products?categoryId=${cat.id}`}
                className="group relative h-44 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-900"
              >
                <img
                  src={resolveImageUrl(cat.imageUrl)}
                  alt={cat.name}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_IMAGE;
                  }}
                  className="w-full h-full object-cover opacity-75 group-hover:scale-105 transition duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-5 flex flex-col justify-end">
                  <h3 className="text-lg font-bold text-white">{cat.name}</h3>
                  <p className="text-xs text-slate-300 line-clamp-1">{cat.description}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Featured Products */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">Featured Products</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Handpicked bestsellers from NexCart</p>
          </div>
          <Link to="/products" className="text-sm font-semibold text-brand-600 hover:underline inline-flex items-center gap-1">
            Explore all <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {featLoading
            ? [1, 2, 3, 4].map((i) => <ProductCardSkeleton key={i} />)
            : featured.map((p) => <ProductCard key={p.id} product={p} wishlistIds={wishlistIds} />)}
        </div>
      </section>

      {/* New Arrivals */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold">New Arrivals</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">Fresh additions to our catalog</p>
          </div>
          <Link to="/products?sortBy=newest" className="text-sm font-semibold text-brand-600 hover:underline inline-flex items-center gap-1">
            See newest <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {newLoading
            ? [1, 2, 3, 4].map((i) => <ProductCardSkeleton key={i} />)
            : newArrivals.map((p) => <ProductCard key={p.id} product={p} wishlistIds={wishlistIds} />)}
        </div>
      </section>
    </div>
  );
}
