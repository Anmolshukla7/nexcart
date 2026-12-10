package com.ecommerce.dto.response;

import lombok.Builder;
import lombok.Data;

import java.time.Instant;
import java.util.Set;

@Data
@Builder
public class UserResponse {
    private Long id;
    private String name;
    private String email;
    private String phone;
    private boolean blocked;
    private Set<String> roles;
    private Instant createdAt;
}
