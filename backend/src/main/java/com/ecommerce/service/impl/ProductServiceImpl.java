package com.ecommerce.service.impl;

import com.ecommerce.dto.request.ProductRequest;
import com.ecommerce.dto.response.PageResponse;
import com.ecommerce.dto.response.ProductResponse;
import com.ecommerce.entity.Category;
import com.ecommerce.entity.Product;
import com.ecommerce.entity.ProductImage;
import com.ecommerce.exception.BadRequestException;
import com.ecommerce.exception.ConflictException;
import com.ecommerce.exception.ResourceNotFoundException;
import com.ecommerce.mapper.EntityMapper;
import com.ecommerce.repository.CategoryRepository;
import com.ecommerce.repository.ProductImageRepository;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.service.FileStorageService;
import com.ecommerce.service.ProductService;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductServiceImpl implements ProductService {

    private final ProductRepository productRepository;
    private final CategoryRepository categoryRepository;
    private final ProductImageRepository productImageRepository;
    private final FileStorageService fileStorageService;
    private final EntityMapper mapper;

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> searchPublicProducts(
            String search,
            Long categoryId,
            BigDecimal minPrice,
            BigDecimal maxPrice,
            Boolean inStock,
            String sortBy,
            String sortDir,
            Pageable pageable
    ) {
        Sort sort = buildProductSort(sortBy, sortDir);
        Pageable sortedPageable = PageRequest.of(pageable.getPageNumber(), pageable.getPageSize(), sort);

        Specification<Product> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isTrue(root.get("active")));
            predicates.add(cb.isTrue(root.get("category").get("active")));

            if (StringUtils.hasText(search)) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("description")), pattern),
                        cb.like(cb.lower(root.get("brand")), pattern),
                        cb.like(cb.lower(root.get("sku")), pattern)
                ));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), maxPrice));
            }
            if (Boolean.TRUE.equals(inStock)) {
                predicates.add(cb.greaterThan(root.get("stock"), 0));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<ProductResponse> page = productRepository.findAll(spec, sortedPageable)
                .map(mapper::toProductResponse);
        return PageResponse.from(page);
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProductResponse> getFeaturedProducts() {
        return productRepository.findTop8ByActiveTrueAndFeaturedTrueOrderByCreatedAtDesc().stream()
                .map(mapper::toProductResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<ProductResponse> getNewArrivals() {
        return productRepository.findTop8ByActiveTrueOrderByCreatedAtDesc().stream()
                .map(mapper::toProductResponse)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ProductResponse getPublicProductById(Long id) {
        Product product = findProduct(id);
        if (!product.isActive()) {
            throw new ResourceNotFoundException("Product not found with id: " + id);
        }
        return mapper.toProductResponse(product);
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<ProductResponse> getAdminProducts(String search, Long categoryId, Pageable pageable) {
        Specification<Product> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (StringUtils.hasText(search)) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("name")), pattern),
                        cb.like(cb.lower(root.get("sku")), pattern),
                        cb.like(cb.lower(root.get("brand")), pattern)
                ));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("category").get("id"), categoryId));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<ProductResponse> page = productRepository.findAll(spec, pageable)
                .map(mapper::toProductResponse);
        return PageResponse.from(page);
    }

    @Override
    @Transactional(readOnly = true)
    public ProductResponse getAdminProductById(Long id) {
        return mapper.toProductResponse(findProduct(id));
    }

    @Override
    @Transactional
    public ProductResponse createProduct(ProductRequest request) {
        String sku = request.getSku().trim().toUpperCase();
        if (productRepository.existsBySkuIgnoreCase(sku)) {
            throw new ConflictException("A product with SKU '" + sku + "' already exists");
        }

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));

        String name = request.getName().trim();
        Product product = Product.builder()
                .name(name)
                .slug(buildUniqueSlug(name, null))
                .sku(sku)
                .description(request.getDescription().trim())
                .price(request.getPrice())
                .discountPercent(request.getDiscountPercent() != null ? request.getDiscountPercent() : BigDecimal.ZERO)
                .stock(request.getStock())
                .brand(request.getBrand() != null ? request.getBrand().trim() : null)
                .category(category)
                .active(request.isActive())
                .featured(request.isFeatured())
                .build();

        if (request.getImageUrls() != null && !request.getImageUrls().isEmpty()) {
            attachImageUrls(product, request.getImageUrls());
        }

        return mapper.toProductResponse(productRepository.save(product));
    }

    @Override
    @Transactional
    public ProductResponse updateProduct(Long id, ProductRequest request) {
        Product product = findProduct(id);
        String sku = request.getSku().trim().toUpperCase();
        if (!product.getSku().equalsIgnoreCase(sku) && productRepository.existsBySkuIgnoreCase(sku)) {
            throw new ConflictException("A product with SKU '" + sku + "' already exists");
        }

        Category category = categoryRepository.findById(request.getCategoryId())
                .orElseThrow(() -> new ResourceNotFoundException("Category not found"));

        String name = request.getName().trim();
        if (!product.getName().equalsIgnoreCase(name)) {
            product.setSlug(buildUniqueSlug(name, id));
        }

        product.setName(name);
        product.setSku(sku);
        product.setDescription(request.getDescription().trim());
        product.setPrice(request.getPrice());
        product.setDiscountPercent(request.getDiscountPercent() != null ? request.getDiscountPercent() : BigDecimal.ZERO);
        product.setStock(request.getStock());
        product.setBrand(request.getBrand() != null ? request.getBrand().trim() : null);
        product.setCategory(category);
        product.setActive(request.isActive());
        product.setFeatured(request.isFeatured());

        if (request.getImageUrls() != null) {
            product.getImages().clear();
            attachImageUrls(product, request.getImageUrls());
        }

        return mapper.toProductResponse(productRepository.save(product));
    }

    @Override
    @Transactional
    public ProductResponse toggleProductStatus(Long id) {
        Product product = findProduct(id);
        product.setActive(!product.isActive());
        return mapper.toProductResponse(productRepository.save(product));
    }

    @Override
    @Transactional
    public void deleteProduct(Long id) {
        Product product = findProduct(id);
        for (ProductImage img : product.getImages()) {
            fileStorageService.delete(img.getImageUrl());
        }
        productRepository.delete(product);
    }

    @Override
    @Transactional
    public ProductResponse uploadProductImages(Long productId, List<MultipartFile> files) {
        if (files == null || files.isEmpty()) {
            throw new BadRequestException("At least one image file is required");
        }
        Product product = findProduct(productId);
        int nextOrder = product.getImages().size();
        boolean hasPrimary = product.getImages().stream().anyMatch(ProductImage::isPrimaryImage);

        for (int i = 0; i < files.size(); i++) {
            String storedUrl = fileStorageService.store(files.get(i), "products");
            ProductImage img = ProductImage.builder()
                    .product(product)
                    .imageUrl(storedUrl)
                    .altText(product.getName())
                    .primaryImage(!hasPrimary && i == 0)
                    .displayOrder(nextOrder + i)
                    .build();
            product.getImages().add(img);
        }
        return mapper.toProductResponse(productRepository.save(product));
    }

    @Override
    @Transactional
    public ProductResponse deleteProductImage(Long productId, Long imageId) {
        Product product = findProduct(productId);
        ProductImage image = productImageRepository.findByIdAndProductId(imageId, productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product image not found"));

        boolean wasPrimary = image.isPrimaryImage();
        fileStorageService.delete(image.getImageUrl());
        product.getImages().remove(image);

        if (wasPrimary && !product.getImages().isEmpty()) {
            product.getImages().get(0).setPrimaryImage(true);
        }
        return mapper.toProductResponse(productRepository.save(product));
    }

    @Override
    @Transactional
    public ProductResponse setPrimaryProductImage(Long productId, Long imageId) {
        Product product = findProduct(productId);
        boolean found = false;
        for (ProductImage img : product.getImages()) {
            boolean isTarget = img.getId().equals(imageId);
            img.setPrimaryImage(isTarget);
            if (isTarget) {
                found = true;
            }
        }
        if (!found) {
            throw new ResourceNotFoundException("Product image not found");
        }
        return mapper.toProductResponse(productRepository.save(product));
    }

    private Product findProduct(Long id) {
        return productRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found with id: " + id));
    }

    private void attachImageUrls(Product product, List<String> urls) {
        int order = 0;
        for (String rawUrl : urls) {
            if (!StringUtils.hasText(rawUrl)) {
                continue;
            }
            ProductImage img = ProductImage.builder()
                    .product(product)
                    .imageUrl(rawUrl.trim())
                    .altText(product.getName())
                    .primaryImage(order == 0)
                    .displayOrder(order++)
                    .build();
            product.getImages().add(img);
        }
    }

    private String buildUniqueSlug(String name, Long excludeId) {
        String baseSlug = SlugUtils.toSlug(name);
        String candidate = baseSlug;
        int counter = 1;
        while (productRepository.findBySlug(candidate)
                .filter(existing -> !existing.getId().equals(excludeId))
                .isPresent()) {
            candidate = baseSlug + "-" + counter++;
        }
        return candidate;
    }

    private Sort buildProductSort(String sortBy, String sortDir) {
        Sort.Direction direction = "asc".equalsIgnoreCase(sortDir) ? Sort.Direction.ASC : Sort.Direction.DESC;
        if (!StringUtils.hasText(sortBy)) {
            return Sort.by(Sort.Direction.DESC, "createdAt");
        }
        return switch (sortBy.toLowerCase()) {
            case "price" -> Sort.by(direction, "price");
            case "rating" -> Sort.by(direction, "averageRating");
            case "name" -> Sort.by(direction, "name");
            default -> Sort.by(direction, "createdAt");
        };
    }
}
