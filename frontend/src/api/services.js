import axiosClient from './axiosClient';

export const authApi = {
  register: (payload) => axiosClient.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => axiosClient.post('/auth/login', payload).then((r) => r.data),
  logout: () => axiosClient.post('/auth/logout').then((r) => r.data),
  forgotPassword: (payload) => axiosClient.post('/auth/forgot-password', payload).then((r) => r.data),
  resetPassword: (payload) => axiosClient.post('/auth/reset-password', payload).then((r) => r.data),
};

export const userApi = {
  getProfile: () => axiosClient.get('/users/me').then((r) => r.data),
  updateProfile: (payload) => axiosClient.put('/users/me', payload).then((r) => r.data),
  changePassword: (payload) => axiosClient.put('/users/me/password', payload).then((r) => r.data),
  getAddresses: () => axiosClient.get('/users/me/addresses').then((r) => r.data),
  addAddress: (payload) => axiosClient.post('/users/me/addresses', payload).then((r) => r.data),
  updateAddress: (id, payload) => axiosClient.put(`/users/me/addresses/${id}`, payload).then((r) => r.data),
  deleteAddress: (id) => axiosClient.delete(`/users/me/addresses/${id}`).then((r) => r.data),
  setDefaultAddress: (id) => axiosClient.patch(`/users/me/addresses/${id}/default`).then((r) => r.data),
};

export const catalogApi = {
  getCategories: () => axiosClient.get('/categories').then((r) => r.data),
  getProducts: (params) => axiosClient.get('/products', { params }).then((r) => r.data),
  getFeatured: () => axiosClient.get('/products/featured').then((r) => r.data),
  getNewArrivals: () => axiosClient.get('/products/new-arrivals').then((r) => r.data),
  getProduct: (id) => axiosClient.get(`/products/${id}`).then((r) => r.data),
};

export const reviewApi = {
  getReviews: (productId, params) =>
    axiosClient.get(`/products/${productId}/reviews`, { params }).then((r) => r.data),
  checkEligibility: (productId) =>
    axiosClient.get(`/products/${productId}/reviews/eligibility`).then((r) => r.data),
  addReview: (productId, payload) =>
    axiosClient.post(`/products/${productId}/reviews`, payload).then((r) => r.data),
};

export const cartApi = {
  getCart: () => axiosClient.get('/cart').then((r) => r.data),
  addItem: (payload) => axiosClient.post('/cart/items', payload).then((r) => r.data),
  updateQuantity: (productId, quantity) =>
    axiosClient.put(`/cart/items/${productId}`, { quantity }).then((r) => r.data),
  removeItem: (productId) => axiosClient.delete(`/cart/items/${productId}`).then((r) => r.data),
  clearCart: () => axiosClient.delete('/cart').then((r) => r.data),
};

export const wishlistApi = {
  getWishlist: () => axiosClient.get('/wishlist').then((r) => r.data),
  add: (productId) => axiosClient.post(`/wishlist/${productId}`).then((r) => r.data),
  remove: (productId) => axiosClient.delete(`/wishlist/${productId}`).then((r) => r.data),
  moveToCart: (productId) => axiosClient.post(`/wishlist/${productId}/move-to-cart`).then((r) => r.data),
};

export const orderApi = {
  getMyOrders: (params) => axiosClient.get('/orders', { params }).then((r) => r.data),
  getOrder: (id) => axiosClient.get(`/orders/${id}`).then((r) => r.data),
  cancelOrder: (id) => axiosClient.post(`/orders/${id}/cancel`).then((r) => r.data),
};

export const paymentApi = {
  createOrder: (payload) => axiosClient.post('/payments/create-order', payload).then((r) => r.data),
  verifyPayment: (payload) => axiosClient.post('/payments/verify', payload).then((r) => r.data),
  recordFailure: (payload) => axiosClient.post('/payments/fail', payload).then((r) => r.data),
};

export const adminApi = {
  getDashboard: () => axiosClient.get('/admin/dashboard').then((r) => r.data),
  // Products
  getProducts: (params) => axiosClient.get('/admin/products', { params }).then((r) => r.data),
  getProduct: (id) => axiosClient.get(`/admin/products/${id}`).then((r) => r.data),
  createProduct: (payload) => axiosClient.post('/admin/products', payload).then((r) => r.data),
  updateProduct: (id, payload) => axiosClient.put(`/admin/products/${id}`, payload).then((r) => r.data),
  toggleProductStatus: (id) => axiosClient.patch(`/admin/products/${id}/toggle-status`).then((r) => r.data),
  deleteProduct: (id) => axiosClient.delete(`/admin/products/${id}`).then((r) => r.data),
  uploadProductImages: (id, files) => {
    const formData = new FormData();
    files.forEach((file) => formData.append('files', file));
    return axiosClient
      .post(`/admin/products/${id}/images`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },
  deleteProductImage: (productId, imageId) =>
    axiosClient.delete(`/admin/products/${productId}/images/${imageId}`).then((r) => r.data),
  setPrimaryProductImage: (productId, imageId) =>
    axiosClient.patch(`/admin/products/${productId}/images/${imageId}/primary`).then((r) => r.data),
  // Categories
  getCategories: (params) => axiosClient.get('/admin/categories', { params }).then((r) => r.data),
  createCategory: (payload) => axiosClient.post('/admin/categories', payload).then((r) => r.data),
  updateCategory: (id, payload) => axiosClient.put(`/admin/categories/${id}`, payload).then((r) => r.data),
  deleteCategory: (id) => axiosClient.delete(`/admin/categories/${id}`).then((r) => r.data),
  // Orders
  getOrders: (params) => axiosClient.get('/admin/orders', { params }).then((r) => r.data),
  getOrder: (id) => axiosClient.get(`/admin/orders/${id}`).then((r) => r.data),
  updateOrderStatus: (id, status) =>
    axiosClient.patch(`/admin/orders/${id}/status`, { status }).then((r) => r.data),
  refundOrder: (id, reason) =>
    axiosClient.post(`/admin/orders/${id}/refund`, reason ? { reason } : {}).then((r) => r.data),
  // Users
  getUsers: (params) => axiosClient.get('/admin/users', { params }).then((r) => r.data),
  toggleUserBlock: (id) => axiosClient.patch(`/admin/users/${id}/toggle-block`).then((r) => r.data),
  // Reviews
  getReviews: (params) => axiosClient.get('/admin/reviews', { params }).then((r) => r.data),
  deleteReview: (id) => axiosClient.delete(`/admin/reviews/${id}`).then((r) => r.data),
};
