package com.ecommerce.controller;

import com.ecommerce.dto.response.CartResponse;
import com.ecommerce.dto.response.MessageResponse;
import com.ecommerce.dto.response.WishlistItemResponse;
import com.ecommerce.security.CustomUserDetails;
import com.ecommerce.service.WishlistService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/wishlist")
@RequiredArgsConstructor
@Tag(name = "Wishlist", description = "Manage user wishlist items")
public class WishlistController {

    private final WishlistService wishlistService;

    @GetMapping
    public ResponseEntity<List<WishlistItemResponse>> getWishlist(@AuthenticationPrincipal CustomUserDetails user) {
        return ResponseEntity.ok(wishlistService.getWishlist(user.getId()));
    }

    @PostMapping("/{productId}")
    public ResponseEntity<WishlistItemResponse> addToWishlist(
            @AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long productId
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(wishlistService.addToWishlist(user.getId(), productId));
    }

    @DeleteMapping("/{productId}")
    public ResponseEntity<MessageResponse> removeFromWishlist(
            @AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long productId
    ) {
        wishlistService.removeFromWishlist(user.getId(), productId);
        return ResponseEntity.ok(new MessageResponse("Removed from wishlist"));
    }

    @PostMapping("/{productId}/move-to-cart")
    public ResponseEntity<CartResponse> moveToCart(
            @AuthenticationPrincipal CustomUserDetails user,
            @PathVariable Long productId
    ) {
        return ResponseEntity.ok(wishlistService.moveToCart(user.getId(), productId));
    }
}
