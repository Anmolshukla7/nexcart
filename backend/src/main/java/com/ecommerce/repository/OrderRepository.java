package com.ecommerce.repository;

import com.ecommerce.entity.Order;
import com.ecommerce.entity.enums.OrderStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<Order, Long>, JpaSpecificationExecutor<Order> {

    @EntityGraph(attributePaths = {"items", "payment"})
    Optional<Order> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"items", "payment"})
    Optional<Order> findWithDetailsByIdAndUserId(Long id, Long userId);

    Page<Order> findAllByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    @Query("""
            SELECT COUNT(o) > 0 FROM Order o
            JOIN o.items oi
            WHERE o.user.id = :userId
              AND oi.product.id = :productId
              AND o.status IN :eligibleStatuses
            """)
    boolean existsPurchasedProductByUser(
            @Param("userId") Long userId,
            @Param("productId") Long productId,
            @Param("eligibleStatuses") Collection<OrderStatus> eligibleStatuses
    );

    @Query("SELECT COALESCE(SUM(o.totalAmount), 0) FROM Order o WHERE o.status IN :paidStatuses")
    BigDecimal sumTotalRevenue(@Param("paidStatuses") Collection<OrderStatus> paidStatuses);

    @Query("""
            SELECT o FROM Order o
            WHERE o.status IN :paidStatuses
              AND o.createdAt >= :since
            ORDER BY o.createdAt ASC
            """)
    List<Order> findPaidOrdersSince(
            @Param("paidStatuses") Collection<OrderStatus> paidStatuses,
            @Param("since") Instant since
    );

    @EntityGraph(attributePaths = {"user", "payment"})
    List<Order> findTop5ByOrderByCreatedAtDesc();
}
