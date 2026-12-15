package com.followwise.identity;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank @Email String email,
        @NotBlank String password,
        @Size(min = 1, max = 100) String workspaceName,
        String inviteCode,
        Boolean termsAccepted,
        @Size(max = 32) String termsVersion
) {
    public RegisterRequest(String email, String password, String workspaceName) {
        this(email, password, workspaceName, null, null, null);
    }

    public RegisterRequest(String email, String password, String workspaceName, String inviteCode) {
        this(email, password, workspaceName, inviteCode, null, null);
    }
}
