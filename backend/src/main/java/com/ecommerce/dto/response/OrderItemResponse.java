package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class OrderItemResponse {
    private Long id;
    private Long productId;
    private String productName;
    private String productSku;
    private String productImageUrl;
    private BigDecimal unitPrice;
    private BigDecimal discountPercent;
    private BigDecimal effectivePrice;
    private Integer quantity;
    private BigDecimal lineTotal;
}
