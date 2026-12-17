package com.followwise.billing;

public class BillingNotConfiguredException extends RuntimeException {
    public BillingNotConfiguredException(String message) {
        super(message);
    }
}
