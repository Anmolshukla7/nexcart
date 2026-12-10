package com.ecommerce.service.impl;

import com.ecommerce.dto.request.CreatePaymentOrderRequest;
import com.ecommerce.dto.request.PaymentFailureRequest;
import com.ecommerce.dto.request.RefundRequest;
import com.ecommerce.dto.request.VerifyPaymentRequest;
import com.ecommerce.dto.response.CreatePaymentOrderResponse;
import com.ecommerce.dto.response.OrderResponse;
import com.ecommerce.entity.*;
import com.ecommerce.entity.enums.OrderStatus;
import com.ecommerce.entity.enums.PaymentStatus;
import com.ecommerce.exception.*;
import com.ecommerce.mapper.EntityMapper;
import com.ecommerce.repository.*;
import com.ecommerce.service.EmailService;
import com.ecommerce.service.PaymentService;
import com.razorpay.RazorpayClient;
import com.razorpay.RazorpayException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.HexFormat;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentServiceImpl implements PaymentService {

    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final CartRepository cartRepository;
    private final AddressRepository addressRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final EmailService emailService;
    private final EntityMapper mapper;

    @Value("${app.razorpay.key-id:}")
    private String razorpayKeyId;

    @Value("${app.razorpay.key-secret:}")
    private String razorpayKeySecret;

    @Value("${app.razorpay.webhook-secret:}")
    private String razorpayWebhookSecret;

    @Override
    @Transactional
    public CreatePaymentOrderResponse createPaymentOrder(Long userId, CreatePaymentOrderRequest request) {
        ensureRazorpayConfigured();

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Order order;
        if (request.getOrderId() != null) {
            order = prepareRetryOrder(userId, request.getOrderId());
        } else {
            if (request.getAddressId() == null) {
                throw new BadRequestException("Shipping address is required");
            }
            order = createPendingOrderFromCart(user, request.getAddressId());
        }

        long amountInPaise = order.getTotalAmount()
                .multiply(BigDecimal.valueOf(100))
                .setScale(0, RoundingMode.HALF_UP)
                .longValueExact();

        String razorpayOrderId = createRazorpayRemoteOrder(order.getOrderNumber(), amountInPaise);

        Payment payment = order.getPayment();
        if (payment == null) {
            payment = Payment.builder()
                    .order(order)
                    .razorpayOrderId(razorpayOrderId)
                    .amount(order.getTotalAmount())
                    .amountInPaise(amountInPaise)
                    .currency("INR")
                    .status(PaymentStatus.CREATED)
                    .build();
            order.setPayment(payment);
        } else {
            payment.setRazorpayOrderId(razorpayOrderId);
            payment.setAmount(order.getTotalAmount());
            payment.setAmountInPaise(amountInPaise);
            payment.setStatus(PaymentStatus.CREATED);
            payment.setFailureReason(null);
        }

        order = orderRepository.save(order);
        log.info("Created Razorpay order {} for order {} (amount={} paise)",
                razorpayOrderId, order.getOrderNumber(), amountInPaise);

        return CreatePaymentOrderResponse.builder()
                .orderId(order.getId())
                .orderNumber(order.getOrderNumber())
                .razorpayOrderId(razorpayOrderId)
                .amountInPaise(amountInPaise)
                .amount(order.getTotalAmount())
                .currency("INR")
                .keyId(razorpayKeyId)
                .prefillName(user.getName())
                .prefillEmail(user.getEmail())
                .prefillPhone(user.getPhone() != null ? user.getPhone() : order.getShippingPhone())
                .build();
    }

    @Override
    @Transactional
    public OrderResponse verifyPayment(Long userId, VerifyPaymentRequest request) {
        ensureRazorpayConfigured();

        Payment payment = paymentRepository.findByRazorpayOrderId(request.getRazorpayOrderId())
                .orElseThrow(() -> new ResourceNotFoundException("Payment record not found"));

        Order order = payment.getOrder();
        if (!order.getUser().getId().equals(userId)) {
            throw new ForbiddenException("You are not authorized to verify this payment");
        }

        if (payment.getStatus() == PaymentStatus.CAPTURED) {
            return mapper.toOrderResponse(order);
        }

        String signedPayload = request.getRazorpayOrderId() + "|" + request.getRazorpayPaymentId();
        boolean valid = verifyHmacSha256(signedPayload, request.getRazorpaySignature(), razorpayKeySecret);
        if (!valid) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason("Signature verification failed");
            order.setStatus(OrderStatus.FAILED);
            orderRepository.save(order);
            throw new BadRequestException("Payment signature verification failed");
        }

        completePaidOrder(order, payment, request.getRazorpayPaymentId(), request.getRazorpaySignature());
        return mapper.toOrderResponse(orderRepository.save(order));
    }

    @Override
    @Transactional
    public OrderResponse recordPaymentFailure(Long userId, PaymentFailureRequest request) {
        Payment payment = paymentRepository.findByRazorpayOrderId(request.getRazorpayOrderId())
                .orElseThrow(() -> new ResourceNotFoundException("Payment record not found"));

        Order order = payment.getOrder();
        if (!order.getUser().getId().equals(userId)) {
            throw new ForbiddenException("You are not authorized to update this payment");
        }

        if (payment.getStatus() != PaymentStatus.CAPTURED) {
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason(StringUtils.hasText(request.getReason())
                    ? request.getReason()
                    : "Payment was cancelled or failed");
            if (order.getStatus() == OrderStatus.PENDING) {
                order.setStatus(OrderStatus.FAILED);
            }
            orderRepository.save(order);
        }

        return mapper.toOrderResponse(order);
    }

    @Override
    @Transactional
    public void handleWebhook(String rawPayload, String razorpaySignature) {
        if (!StringUtils.hasText(razorpayWebhookSecret)) {
            log.warn("Received Razorpay webhook but RAZORPAY_WEBHOOK_SECRET is not configured");
            throw new BadRequestException("Webhook secret is not configured");
        }
        if (!StringUtils.hasText(razorpaySignature)
                || !verifyHmacSha256(rawPayload, razorpaySignature, razorpayWebhookSecret)) {
            log.warn("Rejected Razorpay webhook with invalid signature");
            throw new UnauthorizedException("Invalid webhook signature");
        }

        JSONObject eventJson = new JSONObject(rawPayload);
        String event = eventJson.optString("event", "");
        JSONObject paymentEntity = eventJson
                .optJSONObject("payload") != null
                && eventJson.getJSONObject("payload").optJSONObject("payment") != null
                ? eventJson.getJSONObject("payload").getJSONObject("payment").optJSONObject("entity")
                : null;

        if (paymentEntity == null) {
            log.debug("Ignoring webhook event '{}' without payment entity", event);
            return;
        }

        String razorpayOrderId = paymentEntity.optString("order_id", "");
        String razorpayPaymentId = paymentEntity.optString("id", "");

        if (!StringUtils.hasText(razorpayOrderId)) {
            return;
        }

        Payment payment = paymentRepository.findByRazorpayOrderId(razorpayOrderId).orElse(null);
        if (payment == null) {
            log.warn("Webhook received for unknown Razorpay order {}", razorpayOrderId);
            return;
        }

        Order order = payment.getOrder();

        if ("payment.captured".equals(event)) {
            if (payment.getStatus() == PaymentStatus.CAPTURED) {
                log.info("Idempotent webhook skip: payment {} already captured", razorpayOrderId);
                return;
            }
            completePaidOrder(order, payment, razorpayPaymentId, null);
            orderRepository.save(order);
            log.info("Webhook processed payment.captured for order {}", order.getOrderNumber());
        } else if ("payment.failed".equals(event)) {
            if (payment.getStatus() == PaymentStatus.CAPTURED) {
                return;
            }
            String description = paymentEntity.optString("error_description", "Payment failed");
            payment.setStatus(PaymentStatus.FAILED);
            payment.setFailureReason(description);
            if (order.getStatus() == OrderStatus.PENDING) {
                order.setStatus(OrderStatus.FAILED);
            }
            orderRepository.save(order);
            log.info("Webhook processed payment.failed for order {}", order.getOrderNumber());
        }
    }

    @Override
    @Transactional
    public OrderResponse refundOrder(Long orderId, RefundRequest request) {
        ensureRazorpayConfigured();

        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

        Payment payment = order.getPayment();
        if (payment == null || payment.getStatus() != PaymentStatus.CAPTURED || !StringUtils.hasText(payment.getRazorpayPaymentId())) {
            throw new BadRequestException("Only captured payments can be refunded");
        }
        if (order.getStatus() == OrderStatus.REFUNDED) {
            throw new BadRequestException("Order has already been refunded");
        }

        try {
            RazorpayClient client = new RazorpayClient(razorpayKeyId, razorpayKeySecret);
            JSONObject refundBody = new JSONObject();
            refundBody.put("amount", payment.getAmountInPaise());
            if (request != null && StringUtils.hasText(request.getReason())) {
                JSONObject notes = new JSONObject();
                notes.put("reason", request.getReason());
                refundBody.put("notes", notes);
            }
            com.razorpay.Refund refund = client.payments.refund(payment.getRazorpayPaymentId(), refundBody);
            String refundId = refund.get("id");

            payment.setStatus(PaymentStatus.REFUNDED);
            payment.setRazorpayRefundId(refundId);

            if (order.getStatus() != OrderStatus.CANCELLED) {
                for (OrderItem item : order.getItems()) {
                    Product product = item.getProduct();
                    if (product != null) {
                        product.setStock(product.getStock() + item.getQuantity());
                        productRepository.save(product);
                    }
                }
            }
            order.setStatus(OrderStatus.REFUNDED);
            orderRepository.save(order);
            log.info("Refunded order {} via Razorpay refund {}", order.getOrderNumber(), refundId);
            return mapper.toOrderResponse(order);
        } catch (RazorpayException ex) {
            throw new PaymentException("Failed to initiate Razorpay refund: " + ex.getMessage(), ex);
        }
    }

    private Order prepareRetryOrder(Long userId, Long orderId) {
        Order order = orderRepository.findWithDetailsByIdAndUserId(orderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
        if (order.getStatus() != OrderStatus.PENDING && order.getStatus() != OrderStatus.FAILED) {
            throw new BadRequestException("Only pending or failed orders can be retried");
        }

        BigDecimal recalculatedSubtotal = BigDecimal.ZERO;
        BigDecimal recalculatedMrpTotal = BigDecimal.ZERO;

        for (OrderItem item : order.getItems()) {
            Product product = productRepository.findById(item.getProduct().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product no longer exists"));
            if (!product.isActive()) {
                throw new BadRequestException(product.getName() + " is no longer available");
            }
            if (product.getStock() < item.getQuantity()) {
                throw new ConflictException("Insufficient stock for " + product.getName());
            }

            BigDecimal effectivePrice = product.getEffectivePrice();
            BigDecimal lineTotal = effectivePrice.multiply(BigDecimal.valueOf(item.getQuantity()));
            item.setUnitPrice(product.getPrice());
            item.setDiscountPercent(product.getDiscountPercent());
            item.setEffectivePrice(effectivePrice);
            item.setLineTotal(lineTotal);

            recalculatedSubtotal = recalculatedSubtotal.add(lineTotal);
            recalculatedMrpTotal = recalculatedMrpTotal.add(product.getPrice().multiply(BigDecimal.valueOf(item.getQuantity())));
        }

        recalculatedSubtotal = recalculatedSubtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal savings = recalculatedMrpTotal.subtract(recalculatedSubtotal).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal shippingFee = PricingCalculator.calculateShippingFee(recalculatedSubtotal);
        BigDecimal totalAmount = recalculatedSubtotal.add(shippingFee).setScale(2, RoundingMode.HALF_UP);

        order.setSubtotal(recalculatedSubtotal);
        order.setDiscountAmount(savings);
        order.setShippingFee(shippingFee);
        order.setTaxAmount(BigDecimal.ZERO);
        order.setTotalAmount(totalAmount);
        order.setStatus(OrderStatus.PENDING);

        return orderRepository.save(order);
    }

    private Order createPendingOrderFromCart(User user, Long addressId) {
        Address address = addressRepository.findByIdAndUserId(addressId, user.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Selected shipping address not found"));

        Cart cart = cartRepository.findByUserId(user.getId())
                .orElseThrow(() -> new BadRequestException("Your cart is empty"));

        if (cart.getItems().isEmpty()) {
            throw new BadRequestException("Your cart is empty");
        }

        Order order = Order.builder()
                .orderNumber(generateOrderNumber())
                .user(user)
                .status(OrderStatus.PENDING)
                .shippingFullName(address.getFullName())
                .shippingPhone(address.getPhone())
                .shippingStreetLine1(address.getStreetLine1())
                .shippingStreetLine2(address.getStreetLine2())
                .shippingCity(address.getCity())
                .shippingState(address.getState())
                .shippingPostalCode(address.getPostalCode())
                .shippingCountry(address.getCountry())
                .build();

        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal mrpTotal = BigDecimal.ZERO;

        for (CartItem cartItem : cart.getItems()) {
            Product product = productRepository.findById(cartItem.getProduct().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
            if (!product.isActive()) {
                throw new BadRequestException(product.getName() + " is currently unavailable");
            }
            if (product.getStock() < cartItem.getQuantity()) {
                throw new ConflictException("Insufficient stock for " + product.getName() + ". Available: " + product.getStock());
            }

            BigDecimal effectivePrice = product.getEffectivePrice();
            BigDecimal lineTotal = effectivePrice.multiply(BigDecimal.valueOf(cartItem.getQuantity()));

            OrderItem orderItem = OrderItem.builder()
                    .order(order)
                    .product(product)
                    .productName(product.getName())
                    .productSku(product.getSku())
                    .productImageUrl(mapper.resolvePrimaryImageUrl(product))
                    .unitPrice(product.getPrice())
                    .discountPercent(product.getDiscountPercent())
                    .effectivePrice(effectivePrice)
                    .quantity(cartItem.getQuantity())
                    .lineTotal(lineTotal)
                    .build();

            order.getItems().add(orderItem);
            subtotal = subtotal.add(lineTotal);
            mrpTotal = mrpTotal.add(product.getPrice().multiply(BigDecimal.valueOf(cartItem.getQuantity())));
        }

        subtotal = subtotal.setScale(2, RoundingMode.HALF_UP);
        BigDecimal discountSavings = mrpTotal.subtract(subtotal).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
        BigDecimal shippingFee = PricingCalculator.calculateShippingFee(subtotal);
        BigDecimal totalAmount = subtotal.add(shippingFee).setScale(2, RoundingMode.HALF_UP);

        order.setSubtotal(subtotal);
        order.setDiscountAmount(discountSavings);
        order.setShippingFee(shippingFee);
        order.setTaxAmount(BigDecimal.ZERO);
        order.setTotalAmount(totalAmount);

        return orderRepository.save(order);
    }

    private void completePaidOrder(Order order, Payment payment, String razorpayPaymentId, String signature) {
        for (OrderItem item : order.getItems()) {
            Product product = productRepository.findById(item.getProduct().getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
            if (product.getStock() < item.getQuantity()) {
                throw new ConflictException("Insufficient stock for " + product.getName() + " while finalizing order");
            }
            product.setStock(product.getStock() - item.getQuantity());
            productRepository.save(product);
        }

        payment.setRazorpayPaymentId(razorpayPaymentId);
        if (signature != null) {
            payment.setRazorpaySignature(signature);
        }
        payment.setStatus(PaymentStatus.CAPTURED);
        payment.setFailureReason(null);
        order.setStatus(OrderStatus.PAID);

        cartRepository.findByUserId(order.getUser().getId()).ifPresent(cart -> {
            cart.getItems().clear();
            cartRepository.save(cart);
        });

        emailService.sendOrderConfirmation(order);
    }

    private String createRazorpayRemoteOrder(String orderNumber, long amountInPaise) {
        try {
            RazorpayClient client = new RazorpayClient(razorpayKeyId, razorpayKeySecret);
            JSONObject options = new JSONObject();
            options.put("amount", amountInPaise);
            options.put("currency", "INR");
            options.put("receipt", orderNumber);
            options.put("payment_capture", 1);

            com.razorpay.Order razorpayOrder = client.orders.create(options);
            return razorpayOrder.get("id");
        } catch (RazorpayException ex) {
            log.error("Razorpay order creation failed: {}", ex.getMessage());
            throw new PaymentException("Failed to create Razorpay payment order: " + ex.getMessage(), ex);
        }
    }

    private void ensureRazorpayConfigured() {
        if (!StringUtils.hasText(razorpayKeyId) || !StringUtils.hasText(razorpayKeySecret)) {
            throw new PaymentException("Razorpay credentials are not configured in environment variables");
        }
    }

    private String generateOrderNumber() {
        String datePart = DateTimeFormatter.ofPattern("yyyyMMdd")
                .withZone(ZoneOffset.UTC)
                .format(Instant.now());
        String randomPart = UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        return "NC-" + datePart + "-" + randomPart;
    }

    private boolean verifyHmacSha256(String data, String expectedHexSignature, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKeySpec = new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKeySpec);
            byte[] rawHmac = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            String computedHex = HexFormat.of().formatHex(rawHmac);
            return MessageDigest.isEqual(
                    computedHex.getBytes(StandardCharsets.UTF_8),
                    expectedHexSignature.trim().toLowerCase().getBytes(StandardCharsets.UTF_8)
            );
        } catch (Exception ex) {
            log.error("HMAC SHA256 verification error", ex);
            return false;
        }
    }
}
