package com.followwise.ai;

import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AiRateLimiter {

    private final AiProperties properties;
    private final Clock clock;
    private final ConcurrentHashMap<UUID, Deque<Instant>> requestsByUser = new ConcurrentHashMap<>();

    public AiRateLimiter(AiProperties properties, Clock clock) {
        this.properties = properties;
        this.clock = clock;
    }

    public void checkAndRecord(UUID userId) {
        Instant now = clock.instant();
        Instant cutoff = now.minus(Duration.ofHours(1));
        Deque<Instant> deque = requestsByUser.computeIfAbsent(userId, k -> new ArrayDeque<>());
        synchronized (deque) {
            while (!deque.isEmpty() && deque.peekFirst().isBefore(cutoff)) {
                deque.pollFirst();
            }
            if (deque.size() >= properties.getMaxRequestsPerHour()) {
                throw new AiRateLimitException("AI interview hourly limit reached");
            }
            deque.addLast(now);
        }
    }

    public void clear() {
        requestsByUser.clear();
    }
}
