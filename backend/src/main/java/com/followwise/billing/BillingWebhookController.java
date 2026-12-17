package com.followwise.billing;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/billing/webhook")
public class BillingWebhookController {

    private final BillingService billingService;

    public BillingWebhookController(BillingService billingService) {
        this.billingService = billingService;
    }

    @PostMapping
    public BillingWebhookResponse handleWebhook(
            @RequestBody(required = false) byte[] rawBody,
            @RequestHeader Map<String, String> headers
    ) {
        return billingService.processWebhook(rawBody, headers);
    }
}
