package com.ecommerce.service;

import com.ecommerce.dto.request.UpdateOrderStatusRequest;
import com.ecommerce.dto.response.DashboardResponse;
import com.ecommerce.dto.response.OrderResponse;
import com.ecommerce.dto.response.PageResponse;
import com.ecommerce.entity.enums.OrderStatus;
import org.springframework.data.domain.Pageable;

public interface OrderService {
    PageResponse<OrderResponse> getUserOrders(Long userId, Pageable pageable);

    OrderResponse getUserOrderById(Long userId, Long orderId);

    OrderResponse cancelOrder(Long userId, Long orderId);

    PageResponse<OrderResponse> getAdminOrders(String search, OrderStatus status, Pageable pageable);

    OrderResponse getAdminOrderById(Long orderId);

    OrderResponse updateOrderStatus(Long orderId, UpdateOrderStatusRequest request);

    DashboardResponse getDashboardStats();
}
