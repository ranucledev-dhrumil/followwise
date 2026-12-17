package com.followwise.portal;

public class PortalNotFoundException extends RuntimeException {
    public PortalNotFoundException(String message) {
        super(message);
    }
}
