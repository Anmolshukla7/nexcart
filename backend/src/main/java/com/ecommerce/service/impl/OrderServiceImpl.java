package com.ecommerce.service.impl;

import com.ecommerce.dto.request.UpdateOrderStatusRequest;
import com.ecommerce.dto.response.DashboardResponse;
import com.ecommerce.dto.response.OrderResponse;
import com.ecommerce.dto.response.PageResponse;
import com.ecommerce.dto.response.ProductResponse;
import com.ecommerce.entity.Order;
import com.ecommerce.entity.OrderItem;
import com.ecommerce.entity.Product;
import com.ecommerce.entity.enums.OrderStatus;
import com.ecommerce.exception.BadRequestException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.mapper.EntityMapper;
import com.ecommerce.repository.OrderRepository;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.UserRepository;
import com.ecommerce.service.OrderService;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class OrderServiceImpl implements OrderService {

    private static final int LOW_STOCK_THRESHOLD = 10;
    private static final Set<OrderStatus> PAID_REVENUE_STATUSES = EnumSet.of(
            OrderStatus.PLACED,
            OrderStatus.PAID,
            OrderStatus.PROCESSING,
            OrderStatus.SHIPPED,
            OrderStatus.DELIVERED
    );
    private static final Set<OrderStatus> STOCK_CONSUMED_STATUSES = EnumSet.of(
            OrderStatus.PLACED,
            OrderStatus.PAID,
            OrderStatus.PROCESSING,
            OrderStatus.SHIPPED,
            OrderStatus.DELIVERED
    );

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final EntityMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> getUserOrders(Long userId, Pageable pageable) {
        Page<OrderResponse> page = orderRepository.findAllByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(mapper::toOrderResponse);
        return PageResponse.from(page);
    }

    @Override
    @Transactional(readOnly = true)
    public OrderResponse getUserOrderById(Long userId, Long orderId) {
        Order order = orderRepository.findWithDetailsByIdAndUserId(orderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
        return mapper.toOrderResponse(order);
    }

    @Override
    @Transactional
    public OrderResponse cancelOrder(Long userId, Long orderId) {
        Order order = orderRepository.findWithDetailsByIdAndUserId(orderId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

        if (order.getStatus() == OrderStatus.SHIPPED || order.getStatus() == OrderStatus.DELIVERED) {
            throw new BadRequestException("Order cannot be cancelled after it has been shipped");
        }
        if (order.getStatus() == OrderStatus.CANCELLED || order.getStatus() == OrderStatus.REFUNDED) {
            throw new BadRequestException("Order is already " + order.getStatus().name().toLowerCase());
        }

        if (STOCK_CONSUMED_STATUSES.contains(order.getStatus())) {
            restoreStock(order);
        }

        order.setStatus(OrderStatus.CANCELLED);
        return mapper.toOrderResponse(orderRepository.save(order));
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<OrderResponse> getAdminOrders(String search, OrderStatus status, Pageable pageable) {
        Specification<Order> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (StringUtils.hasText(search)) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("orderNumber")), pattern),
                        cb.like(cb.lower(root.get("shippingFullName")), pattern),
                        cb.like(cb.lower(root.get("user").get("email")), pattern)
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<OrderResponse> page = orderRepository.findAll(spec, pageable)
                .map(mapper::toOrderResponse);
        return PageResponse.from(page);
    }

    @Override
    @Transactional(readOnly = true)
    public OrderResponse getAdminOrderById(Long orderId) {
        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));
        return mapper.toOrderResponse(order);
    }

    @Override
    @Transactional
    public OrderResponse updateOrderStatus(Long orderId, UpdateOrderStatusRequest request) {
        Order order = orderRepository.findWithDetailsById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

        OrderStatus previous = order.getStatus();
        OrderStatus next = request.getStatus();

        if (previous == OrderStatus.REFUNDED && next != OrderStatus.REFUNDED) {
            throw new BadRequestException("Refunded order status cannot be changed");
        }

        if (next == OrderStatus.CANCELLED && STOCK_CONSUMED_STATUSES.contains(previous)) {
            restoreStock(order);
        }

        order.setStatus(next);
        return mapper.toOrderResponse(orderRepository.save(order));
    }

    @Override
    @Transactional(readOnly = true)
    public DashboardResponse getDashboardStats() {
        BigDecimal totalRevenue = orderRepository.sumTotalRevenue(PAID_REVENUE_STATUSES);
        long totalOrders = orderRepository.count();
        long totalUsers = userRepository.count();
        long totalProducts = productRepository.count();
        long lowStockCount = productRepository.countLowStockProducts(LOW_STOCK_THRESHOLD);

        List<ProductResponse> lowStockProducts = productRepository
                .findLowStockProducts(LOW_STOCK_THRESHOLD, PageRequest.of(0, 6))
                .stream()
                .map(mapper::toProductResponse)
                .toList();

        List<OrderResponse> recentOrders = orderRepository.findTop5ByOrderByCreatedAtDesc().stream()
                .map(mapper::toOrderResponse)
                .toList();

        List<DashboardResponse.SalesPoint> salesChart = buildLast14DaysSalesChart();

        return DashboardResponse.builder()
                .totalRevenue(totalRevenue != null ? totalRevenue : BigDecimal.ZERO)
                .totalOrders(totalOrders)
                .totalUsers(totalUsers)
                .totalProducts(totalProducts)
                .lowStockCount(lowStockCount)
                .salesChart(salesChart)
                .lowStockProducts(lowStockProducts)
                .recentOrders(recentOrders)
                .build();
    }

    private List<DashboardResponse.SalesPoint> buildLast14DaysSalesChart() {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        LocalDate startDay = today.minusDays(13);
        Instant since = startDay.atStartOfDay(ZoneOffset.UTC).toInstant();

        List<Order> recentPaidOrders = orderRepository.findPaidOrdersSince(PAID_REVENUE_STATUSES, since);
        Map<LocalDate, BigDecimal> revenueByDate = new LinkedHashMap<>();
        Map<LocalDate, Long> countByDate = new LinkedHashMap<>();

        for (int i = 0; i < 14; i++) {
            LocalDate day = startDay.plusDays(i);
            revenueByDate.put(day, BigDecimal.ZERO);
            countByDate.put(day, 0L);
        }

        for (Order order : recentPaidOrders) {
            LocalDate day = order.getCreatedAt().atZone(ZoneOffset.UTC).toLocalDate();
            if (revenueByDate.containsKey(day)) {
                revenueByDate.put(day, revenueByDate.get(day).add(order.getTotalAmount()));
                countByDate.put(day, countByDate.get(day) + 1);
            }
        }

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("MMM dd");
        List<DashboardResponse.SalesPoint> points = new ArrayList<>();
        for (LocalDate day : revenueByDate.keySet()) {
            points.add(new DashboardResponse.SalesPoint(
                    day.format(fmt),
                    revenueByDate.get(day),
                    countByDate.get(day)
            ));
        }
        return points;
    }

    private void restoreStock(Order order) {
        for (OrderItem item : order.getItems()) {
            Product product = item.getProduct();
            if (product != null) {
                product.setStock(product.getStock() + item.getQuantity());
                productRepository.save(product);
            }
        }
    }
}
