package com.ecommerce.config;

import com.ecommerce.entity.Category;
import com.ecommerce.entity.Product;
import com.ecommerce.entity.ProductImage;
import com.ecommerce.entity.Role;
import com.ecommerce.entity.User;
import com.ecommerce.entity.enums.RoleName;
import com.ecommerce.repository.CategoryRepository;
import com.ecommerce.repository.ProductRepository;
import com.ecommerce.repository.RoleRepository;
import com.ecommerce.repository.UserRepository;
import com.ecommerce.service.impl.SlugUtils;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Component
@RequiredArgsConstructor
@Slf4j
public class DataSeeder implements CommandLineRunner {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final ProductRepository productRepository;
    private final PasswordEncoder passwordEncoder;

    @Value("${app.admin.email}")
    private String adminEmail;

    @Value("${app.admin.password}")
    private String adminPassword;

    @Value("${app.admin.name}")
    private String adminName;

    @Value("${app.seed.sample-data:false}")
    private boolean seedSampleData;

    @Override
    @Transactional
    public void run(String... args) {
        Role userRole = ensureRole(RoleName.ROLE_USER);
        Role adminRole = ensureRole(RoleName.ROLE_ADMIN);
        seedDefaultAdmin(userRole, adminRole);

        if (seedSampleData && categoryRepository.count() == 0 && productRepository.count() == 0) {
            seedCatalog();
        }
    }

    private Role ensureRole(RoleName roleName) {
        return roleRepository.findByName(roleName)
                .orElseGet(() -> roleRepository.save(Role.builder().name(roleName).build()));
    }

    private void seedDefaultAdmin(Role userRole, Role adminRole) {
        if (!StringUtils.hasText(adminEmail) || !StringUtils.hasText(adminPassword)) {
            log.warn("Skipping default admin seed because APP_ADMIN_EMAIL or APP_ADMIN_PASSWORD is not set");
            return;
        }
        String normalizedEmail = adminEmail.trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(normalizedEmail)) {
            return;
        }
        User admin = User.builder()
                .name(adminName)
                .email(normalizedEmail)
                .password(passwordEncoder.encode(adminPassword))
                .phone("+91 9876543210")
                .blocked(false)
                .roles(new HashSet<>(Set.of(userRole, adminRole)))
                .build();
        userRepository.save(admin);
        log.info("Seeded default NexCart admin account: {}", normalizedEmail);
    }

    private void seedCatalog() {
        Category electronics = saveCategory("Electronics", "Precision audio, smart wearables, and flagship computing gear.",
                "https://images.unsplash.com/photo-1498049794561-7780e7231661?auto=format&fit=crop&w=800&q=80");
        Category fashion = saveCategory("Fashion", "Minimalist everyday apparel, sneakers, and outerwear.",
                "https://images.unsplash.com/photo-1445205170230-053b83016050?auto=format&fit=crop&w=800&q=80");
        Category homeLiving = saveCategory("Home & Living", "Architectural lighting, ergonomic workspace, and smart home essentials.",
                "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=800&q=80");
        Category accessories = saveCategory("Accessories", "Carry goods, leather sleeves, and everyday tech organizers.",
                "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80");

        saveProduct("NexSound ANC Studio Headphones", "NX-AUD-101",
                "Active noise-cancelling wireless over-ear headphones with 40-hour battery life, multipoint Bluetooth 5.3, and spatial audio clarity.",
                new BigDecimal("14999.00"), new BigDecimal("20.00"), 24, "NexSound", electronics, true,
                List.of(
                        "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=80",
                        "https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=900&q=80"
                ));

        saveProduct("ChronoPulse AMOLED Smartwatch", "NX-WRB-102",
                "1.43-inch sapphire AMOLED fitness & wellness watch featuring dual-band GPS, ECG monitoring, and 10-day battery endurance.",
                new BigDecimal("11999.00"), new BigDecimal("15.00"), 18, "ChronoPulse", electronics, true,
                List.of(
                        "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=900&q=80",
                        "https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=900&q=80"
                ));

        saveProduct("KeyForge Mechanical Keyboard 75%", "NX-KEY-103",
                "Hot-swappable gasket-mounted aluminum mechanical keyboard with PBT keycaps and tri-mode wireless connectivity.",
                new BigDecimal("8499.00"), new BigDecimal("10.00"), 30, "KeyForge", electronics, true,
                List.of(
                        "https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=900&q=80"
                ));

        saveProduct("AeroStride Running Sneakers", "NX-FSH-201",
                "Breathable engineered knit upper with nitrogen-infused midsole cushioning designed for daily road miles and urban comfort.",
                new BigDecimal("6499.00"), new BigDecimal("15.00"), 42, "AeroStride", fashion, true,
                List.of(
                        "https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=900&q=80",
                        "https://images.unsplash.com/photo-1606107557195-0e29a4b5b4aa?auto=format&fit=crop&w=900&q=80"
                ));

        saveProduct("Nordic Linen Overshirt", "NX-FSH-202",
                "Tailored relaxed-fit overshirt woven from organic European flax linen with corozo nut buttons.",
                new BigDecimal("3299.00"), new BigDecimal("0.00"), 35, "NordicWear", fashion, false,
                List.of(
                        "https://images.unsplash.com/photo-1596755094514-f87e34085b2c?auto=format&fit=crop&w=900&q=80"
                ));

        saveProduct("Lumina Minimal Desk Lamp", "NX-HOM-301",
                "Anodized aluminum architectural task lamp with stepless warm-to-cool dimming and wireless Qi charging base.",
                new BigDecimal("4999.00"), new BigDecimal("12.00"), 8, "Lumina", homeLiving, true,
                List.of(
                        "https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80"
                ));

        saveProduct("Ceramic Pour-Over Coffee Set", "NX-HOM-302",
                "Hand-glazed stoneware dripper and thermal carafe engineered for balanced extraction and slow morning rituals.",
                new BigDecimal("2799.00"), new BigDecimal("5.00"), 15, "Atelier Home", homeLiving, false,
                List.of(
                        "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?auto=format&fit=crop&w=900&q=80"
                ));

        saveProduct("Nomad Weatherproof Tech Backpack", "NX-ACC-401",
                "22L ballistic nylon commuter backpack with padded 16-inch laptop vault, YKK AquaGuard zippers, and luggage pass-through.",
                new BigDecimal("5499.00"), new BigDecimal("18.00"), 6, "NomadCarry", accessories, true,
                List.of(
                        "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=900&q=80"
                ));

        log.info("Seeded sample NexCart categories and products");
    }

    private Category saveCategory(String name, String description, String imageUrl) {
        return categoryRepository.save(Category.builder()
                .name(name)
                .slug(SlugUtils.toSlug(name))
                .description(description)
                .imageUrl(imageUrl)
                .active(true)
                .build());
    }

    private void saveProduct(
            String name,
            String sku,
            String description,
            BigDecimal price,
            BigDecimal discountPercent,
            int stock,
            String brand,
            Category category,
            boolean featured,
            List<String> imageUrls
    ) {
        Product product = Product.builder()
                .name(name)
                .slug(SlugUtils.toSlug(name))
                .sku(sku)
                .description(description)
                .price(price)
                .discountPercent(discountPercent)
                .stock(stock)
                .brand(brand)
                .category(category)
                .active(true)
                .featured(featured)
                .build();

        for (int i = 0; i < imageUrls.size(); i++) {
            product.getImages().add(ProductImage.builder()
                    .product(product)
                    .imageUrl(imageUrls.get(i))
                    .altText(name)
                    .primaryImage(i == 0)
                    .displayOrder(i)
                    .build());
        }
        productRepository.save(product);
    }
}
