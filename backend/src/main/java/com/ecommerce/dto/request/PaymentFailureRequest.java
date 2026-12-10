package com.ecommerce.dto.request;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

@Data
public class PaymentFailureRequest {
    @NotBlank(message = "Razorpay order ID is required")
    private String razorpayOrderId;

    private String reason;
}
