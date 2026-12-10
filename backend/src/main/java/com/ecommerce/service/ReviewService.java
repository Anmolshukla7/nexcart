package com.ecommerce.service;

import com.ecommerce.dto.request.ReviewRequest;
import com.ecommerce.dto.response.PageResponse;
import com.ecommerce.dto.response.ReviewEligibilityResponse;
import com.ecommerce.dto.response.ReviewResponse;
import org.springframework.data.domain.Pageable;

public interface ReviewService {
    PageResponse<ReviewResponse> getProductReviews(Long productId, Pageable pageable);

    ReviewEligibilityResponse checkEligibility(Long userId, Long productId);

    ReviewResponse addReview(Long userId, Long productId, ReviewRequest request);

    PageResponse<ReviewResponse> getAllReviewsAdmin(String search, Pageable pageable);

    void deleteReviewAdmin(Long reviewId);
}
