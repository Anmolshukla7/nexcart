package com.ecommerce.service.impl;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.json.JSONArray;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

@Component
@RequiredArgsConstructor
@Slf4j
public class AsyncMailDispatcher {

    private final JavaMailSender mailSender;
    private final RestClient restClient = RestClient.create();

    @Value("${app.mail.enabled:false}")
    private boolean mailEnabled;

    @Value("${app.mail.provider:smtp}")
    private String mailProvider;

    @Value("${app.mail.from:no-reply@nexcart.com}")
    private String mailFrom;

    @Value("${app.mail.from-name:NexCart}")
    private String mailFromName;

    @Value("${app.mail.brevo-api-key:}")
    private String brevoApiKey;

    @Async
    public void dispatch(String to, String subject, String body) {
        if (!mailEnabled) {
            log.info("[MAIL DISABLED] To: {} | Subject: {}\n{}", to, subject, body);
            return;
        }
        if ("brevo".equalsIgnoreCase(mailProvider)) {
            sendViaBrevo(to, subject, body);
        } else {
            sendViaSmtp(to, subject, body);
        }
    }

    private void sendViaSmtp(String to, String subject, String body) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(mailFrom);
            message.setTo(to);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            log.info("Email sent via SMTP to {} with subject '{}'", to, subject);
        } catch (MailException ex) {
            log.error("Failed to send SMTP email to {}: {}", to, ex.getMessage());
        }
    }

    private void sendViaBrevo(String to, String subject, String body) {
        if (!StringUtils.hasText(brevoApiKey)) {
            log.error("MAIL_PROVIDER is brevo but BREVO_API_KEY is not configured");
            return;
        }
        try {
            JSONObject payload = new JSONObject();
            payload.put("sender", new JSONObject().put("name", mailFromName).put("email", mailFrom));
            payload.put("to", new JSONArray().put(new JSONObject().put("email", to)));
            payload.put("subject", subject);
            payload.put("textContent", body);

            String response = restClient.post()
                    .uri("https://api.brevo.com/v3/smtp/email")
                    .header("api-key", brevoApiKey)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload.toString())
                    .retrieve()
                    .body(String.class);

            log.info("Email sent via Brevo HTTPS API to {}: {}", to, response);
        } catch (Exception ex) {
            log.error("Failed to send Brevo email to {}: {}", to, ex.getMessage());
        }
    }
}
