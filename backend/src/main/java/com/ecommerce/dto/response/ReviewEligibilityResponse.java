package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class ReviewEligibilityResponse {
    private boolean canReview;
    private boolean alreadyReviewed;
    private boolean verifiedPurchase;
}
