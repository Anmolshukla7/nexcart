package com.ecommerce.dto.response;

import com.ecommerce.entity.enums.OrderStatus;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

@Data
@Builder
public class OrderResponse {
    private Long id;
    private String orderNumber;
    private Long userId;
    private String customerName;
    private String customerEmail;
    private OrderStatus status;
    private BigDecimal subtotal;
    private BigDecimal discountAmount;
    private BigDecimal shippingFee;
    private BigDecimal taxAmount;
    private BigDecimal totalAmount;
    private String shippingFullName;
    private String shippingPhone;
    private String shippingStreetLine1;
    private String shippingStreetLine2;
    private String shippingCity;
    private String shippingState;
    private String shippingPostalCode;
    private String shippingCountry;
    private List<OrderItemResponse> items;
    private PaymentResponse payment;
    private Instant createdAt;
    private Instant updatedAt;
}
