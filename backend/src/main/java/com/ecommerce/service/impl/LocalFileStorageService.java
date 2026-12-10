package com.ecommerce.service.impl;

import com.ecommerce.exception.BadRequestException;
import com.ecommerce.service.FileStorageService;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

@Service
@ConditionalOnProperty(name = "app.storage.provider", havingValue = "local", matchIfMissing = true)
@Slf4j
public class LocalFileStorageService implements FileStorageService {

    @Value("${app.upload.dir}")
    private String uploadDir;

    @Value("${app.upload.max-size-bytes:5242880}")
    private long maxSizeBytes;

    private Path rootLocation;

    @PostConstruct
    void init() {
        this.rootLocation = Paths.get(uploadDir).toAbsolutePath().normalize();
        try {
            Files.createDirectories(rootLocation);
        } catch (IOException ex) {
            throw new IllegalStateException("Could not initialize upload storage directory", ex);
        }
    }

    @Override
    public String store(MultipartFile file, String subDirectory) {
        String ext = ImageValidationUtils.validateAndExtractExtension(file, maxSizeBytes);
        String cleanSubDir = sanitizeSubDir(subDirectory);
        Path targetDir = rootLocation.resolve(cleanSubDir).normalize();
        if (!targetDir.startsWith(rootLocation)) {
            throw new BadRequestException("Invalid storage path");
        }

        try {
            Files.createDirectories(targetDir);
            String filename = UUID.randomUUID() + "." + ext;
            Path targetFile = targetDir.resolve(filename).normalize();
            try (InputStream inputStream = file.getInputStream()) {
                Files.copy(inputStream, targetFile, StandardCopyOption.REPLACE_EXISTING);
            }
            return "/uploads/" + cleanSubDir + "/" + filename;
        } catch (IOException ex) {
            log.error("Failed to store uploaded file", ex);
            throw new IllegalStateException("Failed to store uploaded image", ex);
        }
    }

    @Override
    public void delete(String fileUrl) {
        if (!StringUtils.hasText(fileUrl) || !fileUrl.startsWith("/uploads/")) {
            return;
        }
        String relative = fileUrl.substring("/uploads/".length());
        Path target = rootLocation.resolve(relative).normalize();
        if (!target.startsWith(rootLocation)) {
            return;
        }
        try {
            Files.deleteIfExists(target);
        } catch (IOException ex) {
            log.warn("Could not delete file {}: {}", target, ex.getMessage());
        }
    }

    private String sanitizeSubDir(String subDir) {
        if (!StringUtils.hasText(subDir)) {
            return "general";
        }
        return subDir.replaceAll("[^a-zA-Z0-9_-]", "");
    }
}
