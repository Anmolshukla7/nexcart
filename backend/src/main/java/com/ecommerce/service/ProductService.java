package com.ecommerce.service;

import com.ecommerce.dto.request.ProductRequest;
import com.ecommerce.dto.response.PageResponse;
import com.ecommerce.dto.response.ProductResponse;
import org.springframework.data.domain.Pageable;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.List;

public interface ProductService {
    PageResponse<ProductResponse> searchPublicProducts(
            String search,
            Long categoryId,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStock,
            String sortBy,
            String sortDir,
            Pageable pageable
    );

    List<ProductResponse> getFeaturedProducts();

    List<ProductResponse> getNewArrivals();

    ProductResponse getPublicProductById(Long id);

    PageResponse<ProductResponse> getAdminProducts(String search, Long categoryId, Pageable pageable);

    ProductResponse getAdminProductById(Long id);

    ProductResponse createProduct(ProductRequest request);

    ProductResponse updateProduct(Long id, ProductRequest request);

    ProductResponse toggleProductStatus(Long id);

    void deleteProduct(Long id);

    ProductResponse uploadProductImages(Long productId, List<MultipartFile> files);

    ProductResponse deleteProductImage(Long productId, Long imageId);

    ProductResponse setPrimaryProductImage(Long productId, Long imageId);
}
