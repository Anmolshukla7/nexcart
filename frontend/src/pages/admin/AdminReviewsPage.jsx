import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Search, Star, Trash2 } from 'lucide-react';
import { adminApi } from '../../api/services';
import { getErrorMessage } from '../../api/axiosClient';
import { formatDate } from '../../utils/formatters';
import Pagination from '../../components/Pagination';
import { TableSkeleton } from '../../components/Skeletons';

export default function AdminReviewsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);

  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'reviews', { search, page }],
    queryFn: () => adminApi.getReviews({ search, page, size: 10 }),
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteReview,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'reviews'] });
      toast.success('Review deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Review Moderation</h1>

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
            placeholder="Search reviews, products, users..."
            className="w-full pl-9 pr-4 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
          />
        </div>

        {isLoading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : data?.content?.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500">No reviews found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-3 pr-4">Product</th>
                  <th className="py-3 px-4">Reviewer</th>
                  <th className="py-3 px-4">Rating</th>
                  <th className="py-3 px-4">Comment</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 pl-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data?.content?.map((rev) => (
                  <tr key={rev.id}>
                    <td className="py-3 pr-4 font-semibold">{rev.productName}</td>
                    <td className="py-3 px-4 text-xs">{rev.userName}</td>
                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-500">
                        <Star className="w-3.5 h-3.5 fill-current" />
                        {rev.rating}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      {rev.title && <div className="font-medium text-xs">{rev.title}</div>}
                      <div className="text-xs text-slate-500 line-clamp-2">{rev.comment}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500">{formatDate(rev.createdAt)}</td>
                    <td className="py-3 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Delete this review permanently?')) {
                            deleteMutation.mutate(rev.id);
                          }
                        }}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        title="Delete Review"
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
    </div>
  );
}
