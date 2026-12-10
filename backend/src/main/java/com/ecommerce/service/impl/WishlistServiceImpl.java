package com.ecommerce.service.impl;

import com.ecommerce.dto.request.CartItemRequest;
import com.ecommerce.dto.response.CartResponse;
import com.ecommerce.dto.response.WishlistItemResponse;
import com.ecommerce.entity.Product;
import com.ecommerce.entity.User;
import com.ecommerce.entity.WishlistItem;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.mapper.EntityMapper;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.UserRepository;
import com.ecommerce.repository.WishlistItemRepository;
import com.ecommerce.service.CartService;
import com.ecommerce.service.WishlistService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class WishlistServiceImpl implements WishlistService {

    private final WishlistItemRepository wishlistRepository;
    private final UserRepository userRepository;
    private final ProductRepository productRepository;
    private final CartService cartService;
    private final EntityMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public List<WishlistItemResponse> getWishlist(Long userId) {
        return wishlistRepository.findAllByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(mapper::toWishlistItemResponse)
                .toList();
    }

    @Override
    @Transactional
    public WishlistItemResponse addToWishlist(Long userId, Long productId) {
        WishlistItem existing = wishlistRepository.findByUserIdAndProductId(userId, productId).orElse(null);
        if (existing != null) {
            return mapper.toWishlistItemResponse(existing);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        WishlistItem item = WishlistItem.builder()
                .user(user)
                .product(product)
                .build();

        return mapper.toWishlistItemResponse(wishlistRepository.save(item));
    }

    @Override
    @Transactional
    public void removeFromWishlist(Long userId, Long productId) {
        if (!wishlistRepository.existsByUserIdAndProductId(userId, productId)) {
            throw new ResourceNotFoundException("Product not found in wishlist");
        }
        wishlistRepository.deleteByUserIdAndProductId(userId, productId);
    }

    @Override
    @Transactional
    public CartResponse moveToCart(Long userId, Long productId) {
        CartItemRequest req = new CartItemRequest();
        req.setProductId(productId);
        req.setQuantity(1);
        CartResponse cartResponse = cartService.addItem(userId, req);
        wishlistRepository.deleteByUserIdAndProductId(userId, productId);
        return cartResponse;
    }
}
