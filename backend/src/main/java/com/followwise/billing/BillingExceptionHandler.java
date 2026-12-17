package com.followwise.billing;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.net.URI;

@RestControllerAdvice(assignableTypes = {BillingController.class, BillingWebhookController.class})
public class BillingExceptionHandler {

    @ExceptionHandler(BillingWebhookVerificationException.class)
    public ProblemDetail handleWebhookVerification(BillingWebhookVerificationException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Invalid billing webhook");
        pd.setTitle("Bad Request");
        return pd;
    }

    @ExceptionHandler(BillingNotConfiguredException.class)
    public ProblemDetail handleNotConfigured(BillingNotConfiguredException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, "Billing is not configured");
        pd.setType(URI.create("billing_not_configured"));
        pd.setTitle("Conflict");
        return pd;
    }

    @ExceptionHandler(BillingProviderException.class)
    public ProblemDetail handleProviderError(BillingProviderException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_GATEWAY, "Billing provider error");
        pd.setTitle("Bad Gateway");
        return pd;
    }
}
