import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import {
  ArrowUpDown,
  Edit3,
  ImagePlus,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { FALLBACK_IMAGE, formatINR, resolveImageUrl } from '../../utils/formatters';
import Pagination from '../../components/Pagination';
import { TableSkeleton } from '../../components/Skeletons';

const productSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  sku: z.string().min(2, 'SKU is required'),
  description: z.string().min(5, 'Description is required'),
  price: z.coerce.number().positive('Price must be > 0'),
  discountPercent: z.coerce.number().min(0).max(95),
  stock: z.coerce.number().int().min(0),
  brand: z.string().optional(),
  categoryId: z.coerce.number().positive('Category is required'),
  active: z.boolean(),
  featured: z.boolean(),
});

export default function AdminProductsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [pendingFiles, setPendingFiles] = useState([]);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'products', { search, sortBy, sortDir, page }],
    queryFn: () => adminApi.getProducts({ search, sortBy, sortDir, page, size: 10 }),
  });

  const { data: catPage } = useQuery({
    queryKey: ['admin', 'categories', 'all'],
    queryFn: () => adminApi.getCategories({ page: 0, size: 50 }),
  });
  const categories = catPage?.content || [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(productSchema),
  });

  const openCreate = () => {
    setEditingProduct(null);
    setPendingFiles([]);
    reset({
      name: '',
      sku: '',
      description: '',
      price: 999,
      discountPercent: 0,
      stock: 10,
      brand: '',
      categoryId: categories[0]?.id || '',
      active: true,
      featured: false,
    });
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingProduct(p);
    setPendingFiles([]);
    reset({
      name: p.name,
      sku: p.sku,
      description: p.description,
      price: p.price,
      discountPercent: p.discountPercent,
      stock: p.stock,
      brand: p.brand || '',
      categoryId: p.categoryId,
      active: p.active,
      featured: p.featured,
    });
    setModalOpen(true);
  };

  const onSubmit = async (vals) => {
    try {
      let saved;
      if (editingProduct) {
        saved = await adminApi.updateProduct(editingProduct.id, vals);
      } else {
        saved = await adminApi.createProduct(vals);
      }

      if (pendingFiles.length > 0) {
        saved = await adminApi.uploadProductImages(saved.id, pendingFiles);
      }

      toast.success(editingProduct ? 'Product updated' : 'Product created');
      setModalOpen(false);
      setPendingFiles([]);
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleMutation = useMutation({
    mutationFn: adminApi.toggleProductStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      toast.success('Product visibility updated');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteProduct,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      toast.success('Product deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const handleDeleteImage = async (productId, imageId) => {
    try {
      const updated = await adminApi.deleteProductImage(productId, imageId);
      setEditingProduct(updated);
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      toast.success('Image removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSetPrimary = async (productId, imageId) => {
    try {
      const updated = await adminApi.setPrimaryProductImage(productId, imageId);
      setEditingProduct(updated);
      queryClient.invalidateQueries({ queryKey: ['admin', 'products'] });
      toast.success('Primary image updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Products</h1>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700 shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Add Product
        </button>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search by name, SKU, brand..."
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        {isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 pr-4">
                    <button type="button" onClick={() => toggleSort('name')} className="inline-flex items-center gap-1">
                      Product <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">
                    <button type="button" onClick={() => toggleSort('price')} className="inline-flex items-center gap-1">
                      Price <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">
                    <button type="button" onClick={() => toggleSort('stock')} className="inline-flex items-center gap-1">
                      Stock <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data?.content?.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={resolveImageUrl(p.primaryImageUrl)}
                          alt={p.name}
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_IMAGE;
                          }}
                          className="w-10 h-10 rounded-lg object-cover bg-slate-100 dark:bg-slate-800"
                        />
                        <div>
                          <div className="font-semibold line-clamp-1">{p.name}</div>
                          <div className="text-xs text-slate-400">{p.brand || '—'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs">{p.sku}</td>
                    <td className="py-3 px-4 text-xs">{p.categoryName}</td>
                    <td className="py-3 px-4 font-semibold">{formatINR(p.effectivePrice)}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${p.stock <= 10 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 dark:bg-slate-800'}`}>
                        {p.stock}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleMutation.mutate(p.id)}
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          p.active
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {p.active ? 'Enabled' : 'Disabled'}
                      </button>
                    </td>
                    <td className="py-3 pl-4 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        aria-label="Edit product"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`Delete "${p.name}"?`)) {
                            deleteMutation.mutate(p.id);
                          }
                        }}
                        className="p-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600"
                        aria-label="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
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

      {/* Add/Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold">{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Product Name</label>
                  <input {...register('name')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
                  {errors.name && <p className="text-xs text-rose-500 mt-1">{errors.name.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">SKU</label>
                  <input {...register('sku')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
                  {errors.sku && <p className="text-xs text-rose-500 mt-1">{errors.sku.message}</p>}
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Category</label>
                  <select {...register('categoryId')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm">
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Brand</label>
                  <input {...register('brand')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Price (₹)</label>
                  <input type="number" step="0.01" {...register('price')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Discount (%)</label>
                  <input type="number" step="0.01" {...register('discountPercent')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Stock</label>
                  <input type="number" {...register('stock')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
                </div>
                <div className="flex items-center gap-5 pt-5 text-sm">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" {...register('active')} />
                    Enabled
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" {...register('featured')} />
                    Featured
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Description</label>
                <textarea rows={3} {...register('description')} className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
                {errors.description && <p className="text-xs text-rose-500 mt-1">{errors.description.message}</p>}
              </div>

              {editingProduct?.images?.length > 0 && (
                <div>
                  <label className="block text-xs font-medium mb-2">Existing Images</label>
                  <div className="flex flex-wrap gap-3">
                    {editingProduct.images.map((img) => (
                      <div key={img.id} className="relative group w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                        <img src={resolveImageUrl(img.imageUrl)} alt="" className="w-full h-full object-cover" />
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-1 transition">
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(editingProduct.id, img.id)}
                            title="Set Primary"
                            className={`p-1 rounded ${img.primaryImage ? 'text-amber-400' : 'text-white'}`}
                          >
                            <Star className="w-3.5 h-3.5 fill-current" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteImage(editingProduct.id, img.id)}
                            title="Delete Image"
                            className="p-1 rounded text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium mb-1.5">Upload Multiple Product Images (max 5MB each)</label>
                <label className="flex items-center justify-center gap-2 p-4 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 cursor-pointer hover:border-brand-500 text-sm text-slate-500">
                  <ImagePlus className="w-5 h-5 text-brand-600" />
                  {pendingFiles.length > 0
                    ? `${pendingFiles.length} image(s) selected`
                    : 'Click to select JPG, PNG, or WEBP images'}
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => setPendingFiles(Array.from(e.target.files || []))}
                  />
                </label>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-5 py-2 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700"
                >
                  {isSubmitting ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
