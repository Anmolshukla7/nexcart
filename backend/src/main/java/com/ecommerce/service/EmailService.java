package com.ecommerce.service;

import com.ecommerce.entity.Order;
import com.ecommerce.entity.User;

public interface EmailService {
    void sendOrderConfirmation(Order order);

    void sendPasswordResetEmail(User user, String resetToken);
}
