package com.ecommerce.service.impl;

import java.math.BigDecimal;
import java.math.RoundingMode;

public final class PricingCalculator {

    public static final BigDecimal FREE_SHIPPING_THRESHOLD = new BigDecimal("999.00");
    public static final BigDecimal STANDARD_SHIPPING_FEE = new BigDecimal("49.00");

    private PricingCalculator() {
    }

    public static BigDecimal calculateShippingFee(BigDecimal subtotal) {
        if (subtotal == null || subtotal.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (subtotal.compareTo(FREE_SHIPPING_THRESHOLD) >= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        return STANDARD_SHIPPING_FEE;
    }
}
