package com.ecommerce.dto.request;

import jakarta.validation.constraints.*;
import lombok.Data;

import java.math.BigDecimal;
import java.util.List;

@Data
public class ProductRequest {
    @NotBlank(message = "Product name is required")
    @Size(min = 2, max = 200, message = "Product name must be between 2 and 200 characters")
    private String name;

    @NotBlank(message = "SKU is required")
    @Size(min = 2, max = 80, message = "SKU must be between 2 and 80 characters")
    private String sku;

    @NotBlank(message = "Description is required")
    @Size(max = 4000, message = "Description must not exceed 4000 characters")
    private String description;

    @NotNull(message = "Price is required")
    @DecimalMin(value = "0.01", message = "Price must be greater than 0")
    private BigDecimal price;

    @NotNull(message = "Discount percent is required")
    @DecimalMin(value = "0.00", message = "Discount cannot be negative")
    @DecimalMax(value = "95.00", message = "Discount cannot exceed 95%")
    private BigDecimal discountPercent = BigDecimal.ZERO;

    @NotNull(message = "Stock is required")
    @Min(value = 0, message = "Stock cannot be negative")
    private Integer stock;

    @Size(max = 120)
    private String brand;

    @NotNull(message = "Category is required")
    private Long categoryId;

    private boolean active = true;

    private boolean featured = false;

    private List<String> imageUrls;
}
