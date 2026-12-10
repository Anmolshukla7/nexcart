package com.ecommerce.dto.request;

import lombok.Data;

@Data
public class CreatePaymentOrderRequest {
    private Long addressId;
    private Long orderId;
}
