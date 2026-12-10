package com.ecommerce.service.impl;

import com.ecommerce.service.FileStorageService;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.HexFormat;

@Service
@ConditionalOnProperty(name = "app.storage.provider", havingValue = "cloudinary")
@Slf4j
public class CloudinaryFileStorageService implements FileStorageService {

    @Value("${app.cloudinary.cloud-name}")
    private String cloudName;

    @Value("${app.cloudinary.api-key}")
    private String apiKey;

    @Value("${app.cloudinary.api-secret}")
    private String apiSecret;

    @Value("${app.upload.max-size-bytes:5242880}")
    private long maxSizeBytes;

    private final RestClient restClient = RestClient.create();

    @Override
    public String store(MultipartFile file, String subDirectory) {
        String ext = ImageValidationUtils.validateAndExtractExtension(file, maxSizeBytes);
        ensureConfigured();

        String folder = "nexcart/" + (StringUtils.hasText(subDirectory)
                ? subDirectory.replaceAll("[^a-zA-Z0-9_-]", "")
                : "general");
        long timestamp = Instant.now().getEpochSecond();
        String toSign = "folder=" + folder + "&timestamp=" + timestamp + apiSecret;
        String signature = sha1Hex(toSign);

        try {
            byte[] bytes = file.getBytes();
            String safeFilename = file.getOriginalFilename() != null ? file.getOriginalFilename() : ("upload." + ext);
            ByteArrayResource fileResource = new ByteArrayResource(bytes) {
                @Override
                public String getFilename() {
                    return safeFilename;
                }
            };

            HttpHeaders fileHeaders = new HttpHeaders();
            if (StringUtils.hasText(file.getContentType())) {
                fileHeaders.setContentType(MediaType.parseMediaType(file.getContentType()));
            }
            HttpEntity<ByteArrayResource> filePart = new HttpEntity<>(fileResource, fileHeaders);

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", filePart);
            body.add("api_key", apiKey);
            body.add("timestamp", String.valueOf(timestamp));
            body.add("folder", folder);
            body.add("signature", signature);

            String responseJson = restClient.post()
                    .uri("https://api.cloudinary.com/v1_1/" + cloudName + "/image/upload")
                    .contentType(MediaType.MULTIPART_FORM_DATA)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            JSONObject json = new JSONObject(responseJson);
            return json.getString("secure_url");
        } catch (Exception ex) {
            log.error("Cloudinary upload failed: {}", ex.getMessage());
            throw new IllegalStateException("Failed to upload image to Cloudinary", ex);
        }
    }

    @Override
    public void delete(String fileUrl) {
        if (!StringUtils.hasText(fileUrl) || !fileUrl.contains("res.cloudinary.com")) {
            return;
        }
        String publicId = extractPublicId(fileUrl);
        if (!StringUtils.hasText(publicId)) {
            return;
        }

        ensureConfigured();
        long timestamp = Instant.now().getEpochSecond();
        String toSign = "public_id=" + publicId + "&timestamp=" + timestamp + apiSecret;
        String signature = sha1Hex(toSign);

        try {
            MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
            body.add("public_id", publicId);
            body.add("api_key", apiKey);
            body.add("timestamp", String.valueOf(timestamp));
            body.add("signature", signature);

            String responseJson = restClient.post()
                    .uri("https://api.cloudinary.com/v1_1/" + cloudName + "/image/destroy")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(body)
                    .retrieve()
                    .body(String.class);

            log.info("Cloudinary delete response for {}: {}", publicId, responseJson);
        } catch (Exception ex) {
            log.warn("Failed to delete Cloudinary asset {}: {}", publicId, ex.getMessage());
        }
    }

    static String extractPublicId(String fileUrl) {
        int uploadIdx = fileUrl.indexOf("/upload/");
        if (uploadIdx < 0) {
            return null;
        }
        String afterUpload = fileUrl.substring(uploadIdx + "/upload/".length());
        afterUpload = afterUpload.replaceFirst("^v\\d+/", "");
        int dotIdx = afterUpload.lastIndexOf('.');
        return dotIdx > 0 ? afterUpload.substring(0, dotIdx) : afterUpload;
    }

    private void ensureConfigured() {
        if (!StringUtils.hasText(cloudName) || !StringUtils.hasText(apiKey) || !StringUtils.hasText(apiSecret)) {
            throw new IllegalStateException("Cloudinary credentials are not configured");
        }
    }

    private String sha1Hex(String value) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-1").digest(value.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (Exception ex) {
            throw new IllegalStateException("SHA-1 unavailable", ex);
        }
    }
}
