package com.ecommerce.service;

import org.springframework.web.multipart.MultipartFile;

public interface FileStorageService {
    String store(MultipartFile file, String subDirectory);

    void delete(String fileUrl);
}
