package com.ecommerce.service.impl;

import com.ecommerce.dto.request.ReviewRequest;
import com.ecommerce.dto.response.PageResponse;
import com.ecommerce.dto.response.ReviewEligibilityResponse;
import com.ecommerce.dto.response.ReviewResponse;
import com.ecommerce.entity.Product;
import com.ecommerce.entity.Review;
import com.ecommerce.entity.User;
import com.ecommerce.entity.enums.OrderStatus;
import com.ecommerce.exception.ConflictException;
import com.ecommerce.exception.ForbiddenException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.mapper.EntityMapper;
import com.ecommerce.repository.OrderRepository;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.ReviewRepository;
import com.ecommerce.repository.UserRepository;
import com.ecommerce.service.ReviewService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.EnumSet;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class ReviewServiceImpl implements ReviewService {

    private static final Set<OrderStatus> ELIGIBLE_ORDER_STATUSES = EnumSet.of(
            OrderStatus.PLACED,
            OrderStatus.PAID,
            OrderStatus.PROCESSING,
            OrderStatus.SHIPPED,
            OrderStatus.DELIVERED
    );

    private final ReviewRepository reviewRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final OrderRepository orderRepository;
    private final EntityMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ReviewResponse> getProductReviews(Long productId, Pageable pageable) {
        if (!productRepository.existsById(productId)) {
            throw new ResourceNotFoundException("Product not found");
        }
        Page<ReviewResponse> page = reviewRepository.findAllByProductIdOrderByCreatedAtDesc(productId, pageable)
                .map(mapper::toReviewResponse);
        return PageResponse.from(page);
    }

    @Override
    @Transactional(readOnly = true)
    public ReviewEligibilityResponse checkEligibility(Long userId, Long productId) {
        boolean purchased = orderRepository.existsPurchasedProductByUser(userId, productId, ELIGIBLE_ORDER_STATUSES);
        boolean alreadyReviewed = reviewRepository.existsByUserIdAndProductId(userId, productId);
        return ReviewEligibilityResponse.builder()
                .verifiedPurchase(purchased)
                .alreadyReviewed(alreadyReviewed)
                .canReview(purchased && !alreadyReviewed)
                .build();
    }

    @Override
    @Transactional
    public ReviewResponse addReview(Long userId, Long productId, ReviewRequest request) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        boolean purchased = orderRepository.existsPurchasedProductByUser(userId, productId, ELIGIBLE_ORDER_STATUSES);
        if (!purchased) {
            throw new ForbiddenException("Only verified buyers who purchased this product can write a review");
        }
        if (reviewRepository.existsByUserIdAndProductId(userId, productId)) {
            throw new ConflictException("You have already reviewed this product");
        }

        Review review = Review.builder()
                .user(user)
                .product(product)
                .rating(request.getRating())
                .title(request.getTitle() != null ? request.getTitle().trim() : null)
                .comment(request.getComment().trim())
                .verifiedPurchase(true)
                .build();

        review = reviewRepository.save(review);
        recalculateProductRating(product);
        return mapper.toReviewResponse(review);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ReviewResponse> getAllReviewsAdmin(String search, Pageable pageable) {
        Page<ReviewResponse> page = reviewRepository.searchAllReviews(search, pageable)
                .map(mapper::toReviewResponse);
        return PageResponse.from(page);
    }

    @Override
    @Transactional
    public void deleteReviewAdmin(Long reviewId) {
        Review review = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        Product product = review.getProduct();
        reviewRepository.delete(review);
        reviewRepository.flush();
        recalculateProductRating(product);
    }

    private void recalculateProductRating(Product product) {
        Object[] stats = reviewRepository.getRatingStatsByProductId(product.getId());
        if (stats != null && stats.length == 2) {
            Double avg = stats[0] != null ? ((Number) stats[0]).doubleValue() : 0.0;
            int count = stats[1] != null ? ((Number) stats[1]).intValue() : 0;
            product.setAverageRating(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
            product.setReviewCount(count);
        } else {
            product.setAverageRating(BigDecimal.ZERO);
            product.setReviewCount(0);
        }
        productRepository.save(product);
    }
}
