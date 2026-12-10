package com.ecommerce.dto.request;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class RefundRequest {
    @Size(max = 300)
    private String reason;
}
