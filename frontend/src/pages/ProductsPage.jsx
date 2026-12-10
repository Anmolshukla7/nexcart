import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Filter, PackageX, RotateCcw, Search } from 'lucide-react';
import { catalogApi, wishlistApi } from '../api/services';
import { useAuth } from '../context/AuthContext';
import ProductCard from '../components/ProductCard';
import Pagination from '../components/Pagination';
import { ProductCardSkeleton } from '../components/Skeletons';

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { isAuthenticated } = useAuth();

  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const [minPriceInput, setMinPriceInput] = useState(searchParams.get('minPrice') || '');
  const [maxPriceInput, setMaxPriceInput] = useState(searchParams.get('maxPrice') || '');

  const search = searchParams.get('search') || '';
  const categoryId = searchParams.get('categoryId') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const inStock = searchParams.get('inStock') === 'true';
  const sortBy = searchParams.get('sortBy') || 'newest';
  const sortDir = searchParams.get('sortDir') || 'desc';
  const page = Number(searchParams.get('page') || 0);

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: catalogApi.getCategories,
  });

  const { data: wishlist = [] } = useQuery({
    queryKey: ['wishlist'],
    queryFn: wishlistApi.getWishlist,
    enabled: isAuthenticated,
  });
  const wishlistIds = new Set(wishlist.map((w) => w.product.id));

  const queryParams = {
    page,
    size: 12,
    sortBy,
    sortDir,
    ...(search ? { search } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(minPrice ? { minPrice } : {}),
    ...(maxPrice ? { maxPrice } : {}),
    ...(inStock ? { inStock: true } : {}),
  };

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['products', 'list', queryParams],
    queryFn: () => catalogApi.getProducts(queryParams),
  });

  const updateParam = (updates) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined || v === false) {
        next.delete(k);
      } else {
        next.set(k, String(v));
      }
    });
    if (!('page' in updates)) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const handleSortChange = (value) => {
    const [sb, sd] = value.split(':');
    updateParam({ sortBy: sb, sortDir: sd });
  };

  const applyPriceFilter = (e) => {
    e.preventDefault();
    updateParam({ minPrice: minPriceInput, maxPrice: maxPriceInput });
  };

  const resetFilters = () => {
    setSearchInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams({});
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Catalog</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data ? `${data.totalElements} product(s) found` : 'Explore our collection'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam({ search: searchInput.trim() });
            }}
            className="relative"
          >
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products..."
              className="pl-9 pr-4 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-60"
            />
          </form>

          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => handleSortChange(e.target.value)}
            className="px-3.5 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            <option value="newest:desc">Newest First</option>
            <option value="price:asc">Price: Low to High</option>
            <option value="price:desc">Price: High to Low</option>
            <option value="rating:desc">Top Rated</option>
          </select>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-8">
        {/* Filter Sidebar */}
        <aside className="lg:col-span-1 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold flex items-center gap-2 text-sm">
                <Filter className="w-4 h-4 text-brand-600" />
                Filters
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs text-brand-600 hover:underline inline-flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                Reset
              </button>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
                Category
              </h3>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => updateParam({ categoryId: '' })}
                  className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition ${
                    !categoryId
                      ? 'bg-brand-50 dark:bg-brand-950/50 text-brand-600 font-semibold'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  All Categories
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => updateParam({ categoryId: cat.id })}
                    className={`w-full text-left px-3 py-1.5 rounded-lg text-sm transition ${
                      String(categoryId) === String(cat.id)
                        ? 'bg-brand-50 dark:bg-brand-950/50 text-brand-600 font-semibold'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={applyPriceFilter} className="space-y-2.5">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Price Range (₹)
              </h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Min"
                  value={minPriceInput}
                  onChange={(e) => setMinPriceInput(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Max"
                  value={maxPriceInput}
                  onChange={(e) => setMaxPriceInput(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
              <button
                type="submit"
                className="w-full py-1.5 rounded-xl text-xs font-semibold bg-slate-900 dark:bg-slate-800 text-white hover:opacity-90"
              >
                Apply Price
              </button>
            </form>

            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={inStock}
                onChange={(e) => updateParam({ inStock: e.target.checked })}
                className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
              />
              In stock only
            </label>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3">
          {isError ? (
            <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-8 text-center">
              <p className="font-semibold text-rose-700 dark:text-rose-300">
                Failed to load products.
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                className="mt-3 px-4 py-2 rounded-xl text-sm font-semibold bg-rose-600 text-white"
              >
                Retry
              </button>
            </div>
          ) : isLoading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : data?.content?.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
              <PackageX className="w-12 h-12 mx-auto text-slate-400 mb-3" />
              <h3 className="text-lg font-semibold">No matching products</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Try adjusting your search or clearing active filters.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-5 py-2.5 rounded-xl text-sm font-semibold bg-brand-600 text-white"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {data.content.map((p) => (
                  <ProductCard key={p.id} product={p} wishlistIds={wishlistIds} />
                ))}
              </div>
              <Pagination
                page={data.page}
                totalPages={data.totalPages}
                onPageChange={(nextPage) => updateParam({ page: nextPage })}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
