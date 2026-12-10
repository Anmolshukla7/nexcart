package com.ecommerce.service;

import com.ecommerce.dto.request.CreatePaymentOrderRequest;
import com.ecommerce.dto.request.PaymentFailureRequest;
import com.ecommerce.dto.request.RefundRequest;
import com.ecommerce.dto.request.VerifyPaymentRequest;
import com.ecommerce.dto.response.CreatePaymentOrderResponse;
import com.ecommerce.dto.response.OrderResponse;

public interface PaymentService {
    CreatePaymentOrderResponse createPaymentOrder(Long userId, CreatePaymentOrderRequest request);

    OrderResponse verifyPayment(Long userId, VerifyPaymentRequest request);

    OrderResponse recordPaymentFailure(Long userId, PaymentFailureRequest request);

    void handleWebhook(String rawPayload, String razorpaySignature);

    OrderResponse refundOrder(Long orderId, RefundRequest request);
}
