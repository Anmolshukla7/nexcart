package com.ecommerce;

import com.ecommerce.dto.request.CartItemRequest;
import com.ecommerce.dto.request.LoginRequest;
import com.ecommerce.dto.request.RegisterRequest;
import com.ecommerce.dto.request.VerifyPaymentRequest;
import com.ecommerce.entity.*;
import com.ecommerce.entity.enums.OrderStatus;
import com.ecommerce.entity.enums.PaymentStatus;
import com.ecommerce.repository.*;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class EcommerceIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private ProductRepository productRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private OrderRepository orderRepository;

    @Value("${app.razorpay.key-secret}")
    private String razorpayKeySecret;

    @Value("${app.admin.email}")
    private String adminEmail;

    @Value("${app.admin.password}")
    private String adminPassword;

    @Test
    void contextLoadsAndSeededCatalogIsAccessible() throws Exception {
        mockMvc.perform(get("/api/products"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray())
                .andExpect(jsonPath("$.totalElements").value(org.hamcrest.Matchers.greaterThan(0)));

        mockMvc.perform(get("/api/categories"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isArray());
    }

    @Test
    void authRoleProtectionAndCartFlow() throws Exception {
        // Register a normal user
        RegisterRequest reg = new RegisterRequest();
        reg.setName("Test Shopper");
        reg.setEmail("shopper@nexcart.com");
        reg.setPassword("Password@123");
        reg.setPhone("9876543210");

        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.accessToken").isNotEmpty())
                .andExpect(jsonPath("$.refreshToken").isNotEmpty())
                .andReturn();

        JsonNode regJson = objectMapper.readTree(regResult.getResponse().getContentAsString());
        String userToken = regJson.get("accessToken").asText();

        // Normal user must be denied admin endpoints
        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + userToken))
                .andExpect(status().isForbidden());

        // Add product to cart
        Product product = productRepository.findAll().get(0);
        CartItemRequest cartReq = new CartItemRequest();
        cartReq.setProductId(product.getId());
        cartReq.setQuantity(2);

        mockMvc.perform(post("/api/cart/items")
                        .header("Authorization", "Bearer " + userToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(cartReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalItems").value(2));

        // Login as seeded admin
        LoginRequest adminLogin = new LoginRequest();
        adminLogin.setEmail(adminEmail);
        adminLogin.setPassword(adminPassword);

        MvcResult adminResult = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(adminLogin)))
                .andExpect(status().isOk())
                .andReturn();

        String adminToken = objectMapper.readTree(adminResult.getResponse().getContentAsString())
                .get("accessToken").asText();

        mockMvc.perform(get("/api/admin/dashboard")
                        .header("Authorization", "Bearer " + adminToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalProducts").value(org.hamcrest.Matchers.greaterThan(0)));
    }

    @Test
    void razorpayVerifySignatureMarksOrderPaidAndReducesStock() throws Exception {
        RegisterRequest reg = new RegisterRequest();
        reg.setName("Buyer One");
        reg.setEmail("buyer1@nexcart.com");
        reg.setPassword("Password@123");

        MvcResult regResult = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(reg)))
                .andExpect(status().isCreated())
                .andReturn();

        String token = objectMapper.readTree(regResult.getResponse().getContentAsString())
                .get("accessToken").asText();
        User user = userRepository.findByEmailIgnoreCase("buyer1@nexcart.com").orElseThrow();

        Product product = productRepository.findAll().get(0);
        int initialStock = product.getStock();

        Order order = Order.builder()
                .orderNumber("NC-TEST-001")
                .user(user)
                .status(OrderStatus.PENDING)
                .subtotal(product.getEffectivePrice())
                .discountAmount(BigDecimal.ZERO)
                .shippingFee(BigDecimal.ZERO)
                .taxAmount(BigDecimal.ZERO)
                .totalAmount(product.getEffectivePrice())
                .shippingFullName("Buyer One")
                .shippingPhone("9999999999")
                .shippingStreetLine1("123 MG Road")
                .shippingCity("Bengaluru")
                .shippingState("Karnataka")
                .shippingPostalCode("560001")
                .shippingCountry("India")
                .build();

        OrderItem item = OrderItem.builder()
                .order(order)
                .product(product)
                .productName(product.getName())
                .productSku(product.getSku())
                .unitPrice(product.getPrice())
                .discountPercent(product.getDiscountPercent())
                .effectivePrice(product.getEffectivePrice())
                .quantity(1)
                .lineTotal(product.getEffectivePrice())
                .build();
        order.getItems().add(item);

        String rzpOrderId = "order_test_123456";
        String rzpPaymentId = "pay_test_789012";
        Payment payment = Payment.builder()
                .order(order)
                .razorpayOrderId(rzpOrderId)
                .amount(order.getTotalAmount())
                .amountInPaise(order.getTotalAmount().multiply(BigDecimal.valueOf(100)).longValue())
                .currency("INR")
                .status(PaymentStatus.CREATED)
                .build();
        order.setPayment(payment);
        orderRepository.save(order);

        String signature = hmacSha256(rzpOrderId + "|" + rzpPaymentId, razorpayKeySecret);
        VerifyPaymentRequest verifyReq = new VerifyPaymentRequest();
        verifyReq.setRazorpayOrderId(rzpOrderId);
        verifyReq.setRazorpayPaymentId(rzpPaymentId);
        verifyReq.setRazorpaySignature(signature);

        mockMvc.perform(post("/api/payments/verify")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(verifyReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PAID"))
                .andExpect(jsonPath("$.payment.status").value("CAPTURED"));

        Product updatedProduct = productRepository.findById(product.getId()).orElseThrow();
        assertThat(updatedProduct.getStock()).isEqualTo(initialStock - 1);
    }

    private String hmacSha256(String data, String secret) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
    }
}
