package com.followwise.app;

import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.UUID;

public record AppResponse(
        UUID id,
        UUID workspaceId,
        String name,
        String templateKey,
        String appIcon,
        int currentVersion,
        Instant createdAt,
        Instant updatedAt,
        Instant archivedAt,
        boolean remindersEnabled,
        JsonNode definition
) {
}
