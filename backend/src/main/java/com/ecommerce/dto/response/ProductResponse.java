package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Data
@Builder
public class ProductResponse {
    private Long id;
    private String name;
    private String slug;
    private String sku;
    private String description;
    private BigDecimal price;
    private BigDecimal discountPercent;
    private BigDecimal effectivePrice;
    private Integer stock;
    private String brand;
    private boolean active;
    private boolean featured;
    private BigDecimal averageRating;
    private Integer reviewCount;
    private Long categoryId;
    private String categoryName;
    private String categorySlug;
    private String primaryImageUrl;
    private List<ProductImageResponse> images;
    private Instant createdAt;
}
