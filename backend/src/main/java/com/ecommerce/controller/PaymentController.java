package com.ecommerce.controller;

import com.ecommerce.dto.request.CreatePaymentOrderRequest;
import com.ecommerce.dto.request.PaymentFailureRequest;
import com.ecommerce.dto.request.VerifyPaymentRequest;
import com.ecommerce.dto.response.CreatePaymentOrderResponse;
import com.ecommerce.dto.response.MessageResponse;
import com.ecommerce.dto.response.OrderResponse;
import com.ecommerce.security.CustomUserDetails;
import com.ecommerce.service.PaymentService;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/payments")
@RequiredArgsConstructor
@Tag(name = "Payments (Razorpay)", description = "Create Razorpay orders, verify checkout signatures, handle failures and webhooks")
public class PaymentController {

    private final PaymentService paymentService;

    @PostMapping("/create-order")
    public ResponseEntity<CreatePaymentOrderResponse> createOrder(
            @AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody CreatePaymentOrderRequest request
    ) {
        return ResponseEntity.ok(paymentService.createPaymentOrder(user.getId(), request));
    }

    @PostMapping("/verify")
    public ResponseEntity<OrderResponse> verifyPayment(
            @AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody VerifyPaymentRequest request
    ) {
        return ResponseEntity.ok(paymentService.verifyPayment(user.getId(), request));
    }

    @PostMapping("/fail")
    public ResponseEntity<OrderResponse> recordFailure(
            @AuthenticationPrincipal CustomUserDetails user,
            @Valid @RequestBody PaymentFailureRequest request
    ) {
        return ResponseEntity.ok(paymentService.recordPaymentFailure(user.getId(), request));
    }

    @PostMapping("/webhook")
    public ResponseEntity<MessageResponse> handleWebhook(
            @RequestBody String rawPayload,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature
    ) {
        paymentService.handleWebhook(rawPayload, signature);
        return ResponseEntity.ok(new MessageResponse("Webhook processed"));
    }
}
