import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';
import { KeyRound, MapPin, Plus, Star, Trash2, User } from 'lucide-react';
import { userApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const addressSchema = z.object({
  fullName: z.string().min(2, 'Required'),
  phone: z.string().min(6, 'Required'),
  streetLine1: z.string().min(3, 'Required'),
  streetLine2: z.string().optional(),
  city: z.string().min(2, 'Required'),
  state: z.string().min(2, 'Required'),
  postalCode: z.string().min(4, 'Required'),
  country: z.string().min(2, 'Required'),
  defaultAddress: z.boolean().optional(),
});

export default function ProfilePage() {
  const { user, updateUserState } = useAuth();
  const queryClient = useQueryClient();
  const [showAddAddress, setShowAddAddress] = useState(false);

  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    values: { name: user?.name || '', phone: user?.phone || '' },
  });

  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
  });

  const addressForm = useForm({
    resolver: zodResolver(addressSchema),
    defaultValues: { country: 'India', defaultAddress: false },
  });

  const { data: addresses = [] } = useQuery({
    queryKey: ['addresses'],
    queryFn: userApi.getAddresses,
  });

  const onSaveProfile = async (vals) => {
    try {
      const updated = await userApi.updateProfile(vals);
      updateUserState(updated);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const onChangePassword = async (vals) => {
    try {
      await userApi.changePassword(vals);
      passwordForm.reset();
      toast.success('Password updated');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const addAddressMutation = useMutation({
    mutationFn: userApi.addAddress,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      addressForm.reset({ country: 'India', defaultAddress: false });
      setShowAddAddress(false);
      toast.success('Address added');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const deleteAddressMutation = useMutation({
    mutationFn: userApi.deleteAddress,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      toast.success('Address deleted');
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const setDefaultMutation = useMutation({
    mutationFn: userApi.setDefaultAddress,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      toast.success('Default address updated');
    },
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <h1 className="text-3xl font-bold">Account Settings</h1>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Profile Form */}
        <form
          onSubmit={profileForm.handleSubmit(onSaveProfile)}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <h2 className="font-bold flex items-center gap-2">
            <User className="w-5 h-5 text-brand-600" />
            Personal Details
          </h2>
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <input
              type="text"
              disabled
              value={user?.email || ''}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 text-sm text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              {...profileForm.register('name')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            {profileForm.formState.errors.name && (
              <p className="text-xs text-rose-500 mt-1">{profileForm.formState.errors.name.message}</p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Phone</label>
            <input
              {...profileForm.register('phone')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={profileForm.formState.isSubmitting}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-brand-600 text-white hover:bg-brand-700"
          >
            Save Changes
          </button>
        </form>

        {/* Change Password */}
        <form
          onSubmit={passwordForm.handleSubmit(onChangePassword)}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <h2 className="font-bold flex items-center gap-2">
            <KeyRound className="w-5 h-5 text-brand-600" />
            Change Password
          </h2>
          <div>
            <label className="block text-xs font-medium mb-1">Current Password</label>
            <input
              type="password"
              {...passwordForm.register('currentPassword')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">New Password</label>
            <input
              type="password"
              {...passwordForm.register('newPassword')}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
            />
            {passwordForm.formState.errors.newPassword && (
              <p className="text-xs text-rose-500 mt-1">{passwordForm.formState.errors.newPassword.message}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={passwordForm.formState.isSubmitting}
            className="px-5 py-2.5 rounded-xl text-sm font-semibold bg-slate-900 dark:bg-slate-800 text-white hover:opacity-90"
          >
            Update Password
          </button>
        </form>
      </div>

      {/* Saved Addresses */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-bold flex items-center gap-2">
            <MapPin className="w-5 h-5 text-brand-600" />
            Saved Addresses
          </h2>
          <button
            type="button"
            onClick={() => setShowAddAddress((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-brand-600 text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            {showAddAddress ? 'Close' : 'Add Address'}
          </button>
        </div>

        {showAddAddress && (
          <form
            onSubmit={addressForm.handleSubmit((vals) => addAddressMutation.mutate(vals))}
            className="grid sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          >
            <input {...addressForm.register('fullName')} placeholder="Full Name" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input {...addressForm.register('phone')} placeholder="Phone" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input {...addressForm.register('streetLine1')} placeholder="Street Address" className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input {...addressForm.register('city')} placeholder="City" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input {...addressForm.register('state')} placeholder="State" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input {...addressForm.register('postalCode')} placeholder="Postal Code" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <input {...addressForm.register('country')} placeholder="Country" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm" />
            <div className="sm:col-span-2 flex justify-between items-center pt-1">
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" {...addressForm.register('defaultAddress')} />
                Default address
              </label>
              <button type="submit" className="px-4 py-2 rounded-xl text-xs font-semibold bg-brand-600 text-white">
                Save
              </button>
            </div>
          </form>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          {addresses.map((addr) => (
            <div key={addr.id} className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 flex justify-between gap-3">
              <div className="text-xs space-y-1">
                <div className="font-semibold text-sm flex items-center gap-2">
                  {addr.fullName}
                  {addr.defaultAddress && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] bg-brand-100 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300">
                      Default
                    </span>
                  )}
                </div>
                <div className="text-slate-500">{addr.phone}</div>
                <div className="text-slate-600 dark:text-slate-300">
                  {addr.streetLine1}, {addr.city}, {addr.state} - {addr.postalCode}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                {!addr.defaultAddress && (
                  <button
                    type="button"
                    onClick={() => setDefaultMutation.mutate(addr.id)}
                    className="text-xs text-brand-600 hover:underline inline-flex items-center gap-1"
                  >
                    <Star className="w-3 h-3" /> Default
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => deleteAddressMutation.mutate(addr.id)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
