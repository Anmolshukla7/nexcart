package com.ecommerce.repository;

import com.ecommerce.entity.Review;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ReviewRepository extends JpaRepository<Review, Long> {

    @EntityGraph(attributePaths = {"user"})
    Page<Review> findAllByProductIdOrderByCreatedAtDesc(Long productId, Pageable pageable);

    boolean existsByUserIdAndProductId(Long userId, Long productId);

    Optional<Review> findByUserIdAndProductId(Long userId, Long productId);

    @Query("SELECT AVG(r.rating), COUNT(r) FROM Review r WHERE r.product.id = :productId")
    Object[] getRatingStatsByProductId(@Param("productId") Long productId);

    @EntityGraph(attributePaths = {"user", "product"})
    @Query("""
            SELECT r FROM Review r
            WHERE (:search IS NULL OR :search = ''
                OR LOWER(r.comment) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(r.title) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(r.product.name) LIKE LOWER(CONCAT('%', :search, '%'))
                OR LOWER(r.user.name) LIKE LOWER(CONCAT('%', :search, '%')))
            """)
    Page<Review> searchAllReviews(@Param("search") String search, Pageable pageable);
}
