package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
public class CartResponse {
    private Long id;
    private List<CartItemResponse> items;
    private int totalItems;
    private BigDecimal subtotal;
    private BigDecimal discountSavings;
    private BigDecimal shippingFee;
    private BigDecimal freeShippingThreshold;
    private BigDecimal totalAmount;
}
