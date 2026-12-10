package com.ecommerce.controller;

import com.ecommerce.dto.response.PageResponse;
import com.ecommerce.dto.response.UserResponse;
import com.ecommerce.security.CustomUserDetails;
import com.ecommerce.service.UserService;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Users", description = "List and block/unblock user accounts")
public class AdminUserController {

    private final UserService userService;

    @GetMapping
    public ResponseEntity<PageResponse<UserResponse>> getUsers(
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size
    ) {
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        String safeSort = switch (sortBy) {
            case "name", "email", "createdAt", "blocked" -> sortBy;
            default -> "createdAt";
        };
        return ResponseEntity.ok(userService.getAllUsers(
                search,
                PageRequest.of(Math.max(page, 0), Math.min(size, 50), Sort.by(direction, safeSort))
        ));
    }

    @PatchMapping("/{id}/toggle-block")
    public ResponseEntity<UserResponse> toggleBlock(
            @PathVariable Long id,
            @AuthenticationPrincipal CustomUserDetails admin
    ) {
        return ResponseEntity.ok(userService.toggleUserBlock(id, admin.getId()));
    }
}
