package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;

@Data
@Builder
public class WishlistItemResponse {
    private Long id;
    private ProductResponse product;
    private Instant createdAt;
}
