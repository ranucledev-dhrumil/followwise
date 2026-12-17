package com.followwise.portal;

public class PortalConflictException extends RuntimeException {
    private final String conflictType;

    public PortalConflictException(String conflictType, String message) {
        super(message);
        this.conflictType = conflictType;
    }

    public String getConflictType() {
        return conflictType;
    }
}
