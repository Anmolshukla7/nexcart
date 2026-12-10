package com.ecommerce.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
@Builder
public class DashboardResponse {
    private BigDecimal totalRevenue;
    private long totalOrders;
    private long totalUsers;
    private long totalProducts;
    private long lowStockCount;
    private List<SalesPoint> salesChart;
    private List<ProductResponse> lowStockProducts;
    private List<OrderResponse> recentOrders;

    @Data
    @AllArgsConstructor
    public static class SalesPoint {
        private String date;
        private BigDecimal revenue;
        private long orders;
    }
}
