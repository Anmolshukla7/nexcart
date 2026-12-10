import { createContext, useContext } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { cartApi } from '../api/services';
import { getErrorMessage } from '../api/axiosClient';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  items: [],
  totalItems: 0,
  subtotal: 0,
  discountSavings: 0,
  shippingFee: 0,
  freeShippingThreshold: 999,
  totalAmount: 0,
};

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();

  const { data: cart = EMPTY_CART, isLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: cartApi.getCart,
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const addMutation = useMutation({
    mutationFn: ({ productId, quantity }) => cartApi.addItem({ productId, quantity }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      toast.success('Added to cart');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not add item to cart')),
  });

  const updateMutation = useMutation({
    mutationFn: ({ productId, quantity }) => cartApi.updateQuantity(productId, quantity),
    onSuccess: (updated) => queryClient.setQueryData(['cart'], updated),
    onError: (err) => toast.error(getErrorMessage(err, 'Could not update cart quantity')),
  });

  const removeMutation = useMutation({
    mutationFn: (productId) => cartApi.removeItem(productId),
    onSuccess: (updated) => {
      queryClient.setQueryData(['cart'], updated);
      toast.success('Item removed from cart');
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Could not remove item')),
  });

  const clearMutation = useMutation({
    mutationFn: () => cartApi.clearCart(),
    onSuccess: () => {
      queryClient.setQueryData(['cart'], EMPTY_CART);
    },
  });

  const refreshCart = () => queryClient.invalidateQueries({ queryKey: ['cart'] });

  return (
    <CartContext.Provider
      value={{
        cart: isAuthenticated ? cart : EMPTY_CART,
        isLoading: isAuthenticated && isLoading,
        addToCart: addMutation.mutateAsync,
        updateQuantity: updateMutation.mutateAsync,
        removeFromCart: removeMutation.mutateAsync,
        clearCart: clearMutation.mutateAsync,
        isUpdating:
          addMutation.isPending ||
          updateMutation.isPending ||
          removeMutation.isPending,
        refreshCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
