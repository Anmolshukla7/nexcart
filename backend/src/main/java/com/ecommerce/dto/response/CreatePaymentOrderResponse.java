package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;

@Data
@Builder
public class CreatePaymentOrderResponse {
    private Long orderId;
    private String orderNumber;
    private String razorpayOrderId;
    private Long amountInPaise;
    private BigDecimal amount;
    private String currency;
    private String keyId;
    private String prefillName;
    private String prefillEmail;
    private String prefillPhone;
}
