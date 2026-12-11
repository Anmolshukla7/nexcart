package com.ecommerce.service.impl;

import com.ecommerce.entity.Order;
import com.ecommerce.entity.OrderItem;
import com.ecommerce.entity.User;
import com.ecommerce.service.EmailService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EmailServiceImpl implements EmailService {

    private final AsyncMailDispatcher mailDispatcher;

    @Value("${app.frontend.url:http://localhost:5173}")
    private String frontendUrl;

    @Override
    public void sendOrderConfirmation(Order order) {
        String recipientEmail = order.getUser().getEmail();
        String subject = "NexCart Order Confirmed - " + order.getOrderNumber();
        StringBuilder body = new StringBuilder();
        body.append("Hi ").append(order.getShippingFullName()).append(",\n\n")
                .append("Thank you for shopping with NexCart! Your payment has been received and your order is confirmed.\n\n")
                .append("Order Number: ").append(order.getOrderNumber()).append("\n")
                .append("Total Paid: INR ").append(order.getTotalAmount()).append("\n\n")
                .append("Items:\n");

        for (OrderItem item : order.getItems()) {
            body.append("- ").append(item.getProductName())
                    .append(" x ").append(item.getQuantity())
                    .append(" (INR ").append(item.getLineTotal()).append(")\n");
        }

        body.append("\nShipping Address:\n")
                .append(order.getShippingFullName()).append("\n")
                .append(order.getShippingStreetLine1()).append("\n")
                .append(order.getShippingCity()).append(", ")
                .append(order.getShippingState()).append(" - ")
                .append(order.getShippingPostalCode()).append("\n\n")
                .append("Track your order anytime at: ").append(frontendUrl).append("/orders/").append(order.getId()).append("\n\n")
                .append("Regards,\nNexCart Team");

        mailDispatcher.dispatch(recipientEmail, subject, body.toString());
    }

    @Override
    public void sendPasswordResetEmail(User user, String resetToken) {
        String recipientEmail = user.getEmail();
        String resetLink = frontendUrl + "/reset-password?token=" + resetToken;
        String subject = "NexCart Password Reset Request";
        String body = "Hi " + user.getName() + ",\n\n"
                + "We received a request to reset your NexCart password.\n"
                + "Use the link below (valid for 30 minutes):\n"
                + resetLink + "\n\n"
                + "Or use this reset token directly: " + resetToken + "\n\n"
                + "If you did not request this, you can safely ignore this email.\n\n"
                + "Regards,\nNexCart Team";

        mailDispatcher.dispatch(recipientEmail, subject, body);
    }
}
