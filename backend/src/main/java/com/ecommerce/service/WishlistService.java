package com.ecommerce.service;

import com.ecommerce.dto.response.CartResponse;
import com.ecommerce.dto.response.WishlistItemResponse;

import java.util.List;

public interface WishlistService {
    List<WishlistItemResponse> getWishlist(Long userId);

    WishlistItemResponse addToWishlist(Long userId, Long productId);

    void removeFromWishlist(Long userId, Long productId);

    CartResponse moveToCart(Long userId, Long productId);
}
