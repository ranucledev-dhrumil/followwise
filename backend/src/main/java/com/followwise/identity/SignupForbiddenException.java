package com.followwise.identity;

public class SignupForbiddenException extends RuntimeException {
    public SignupForbiddenException() {
        super("Forbidden");
    }
}
