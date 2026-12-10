package com.ecommerce.service;

import com.ecommerce.dto.request.CartItemRequest;
import com.ecommerce.dto.request.UpdateCartItemRequest;
import com.ecommerce.dto.response.CartResponse;

public interface CartService {
    CartResponse getCart(Long userId);

    CartResponse addItem(Long userId, CartItemRequest request);

    CartResponse updateItemQuantity(Long userId, Long productId, UpdateCartItemRequest request);

    CartResponse removeItem(Long userId, Long productId);

    void clearCart(Long userId);
}
