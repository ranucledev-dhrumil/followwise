package com.followwise.identity;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class AuthRateLimiter {

    private static final int MAX_ENTRIES = 10_000;
    private static final Duration MINUTE_WINDOW = Duration.ofMinutes(1);
    private static final Duration HOUR_WINDOW = Duration.ofHours(1);
    private static final Duration LOGIN_WINDOW = Duration.ofMinutes(15);

    private Clock clock;
    private int rateLimitPerMinute;
    private int maxRegistrationsPerIpPerHour;
    private int loginIpMaxFailures = 10;
    private int loginIpEmailMaxFailures = 5;

    private final ConcurrentHashMap<String, WindowCounter> burstCounters = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, WindowCounter> regHourlyCounters = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, WindowCounter> loginIpCounters = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, WindowCounter> loginIpEmailCounters = new ConcurrentHashMap<>();

    @Autowired
    public AuthRateLimiter(
            @Value("${app.auth.rate-limit-per-minute:60}") int rateLimitPerMinute,
            @Value("${app.auth.max-registrations-per-ip-per-hour:20}") int maxRegistrationsPerIpPerHour,
            @Value("${app.auth.login-ip-max-failures:10}") int loginIpMaxFailures,
            @Value("${app.auth.login-ip-email-max-failures:5}") int loginIpEmailMaxFailures
    ) {
        this(Clock.systemUTC(), rateLimitPerMinute, maxRegistrationsPerIpPerHour);
        this.loginIpMaxFailures = loginIpMaxFailures;
        this.loginIpEmailMaxFailures = loginIpEmailMaxFailures;
    }

    public AuthRateLimiter(Clock clock, int rateLimitPerMinute, int maxRegistrationsPerIpPerHour) {
        this.clock = clock;
        this.rateLimitPerMinute = rateLimitPerMinute;
        this.maxRegistrationsPerIpPerHour = maxRegistrationsPerIpPerHour;
    }

    public void setClock(Clock clock) {
        this.clock = clock;
    }

    public void setRateLimitPerMinute(int rateLimitPerMinute) {
        this.rateLimitPerMinute = rateLimitPerMinute;
    }

    public void setMaxRegistrationsPerIpPerHour(int maxRegistrationsPerIpPerHour) {
        this.maxRegistrationsPerIpPerHour = maxRegistrationsPerIpPerHour;
    }

    public void setLoginIpMaxFailures(int loginIpMaxFailures) {
        this.loginIpMaxFailures = loginIpMaxFailures;
    }

    public void setLoginIpEmailMaxFailures(int loginIpEmailMaxFailures) {
        this.loginIpEmailMaxFailures = loginIpEmailMaxFailures;
    }

    public void clear() {
        burstCounters.clear();
        regHourlyCounters.clear();
        loginIpCounters.clear();
        loginIpEmailCounters.clear();
    }

    public void checkAuthBurst(String ip) {
        String key = normalizeIp(ip);
        Instant now = clock.instant();
        evictIfNeeded(burstCounters, now, MINUTE_WINDOW);
        int count = increment(burstCounters, key, now, MINUTE_WINDOW);
        if (count > rateLimitPerMinute) {
            throw new RateLimitExceededException("Too many requests", 60);
        }
    }

    public void checkRegistrationIpHourly(String ip) {
        String key = normalizeIp(ip);
        Instant now = clock.instant();
        evictIfNeeded(regHourlyCounters, now, HOUR_WINDOW);
        int count = increment(regHourlyCounters, key, now, HOUR_WINDOW);
        if (count > maxRegistrationsPerIpPerHour) {
            throw new RateLimitExceededException("Too many registrations", 3600);
        }
    }

    public boolean isLoginThrottled(String ip, String normalizedEmail) {
        Instant now = clock.instant();
        String normIp = normalizeIp(ip);
        String pairKey = normIp + "|" + (normalizedEmail != null ? normalizedEmail : "");
        return getCount(loginIpCounters, normIp, now, LOGIN_WINDOW) >= loginIpMaxFailures
                || getCount(loginIpEmailCounters, pairKey, now, LOGIN_WINDOW) >= loginIpEmailMaxFailures;
    }

    public void recordLoginFailure(String ip, String normalizedEmail) {
        Instant now = clock.instant();
        String normIp = normalizeIp(ip);
        String pairKey = normIp + "|" + (normalizedEmail != null ? normalizedEmail : "");
        evictIfNeeded(loginIpCounters, now, LOGIN_WINDOW);
        evictIfNeeded(loginIpEmailCounters, now, LOGIN_WINDOW);
        increment(loginIpCounters, normIp, now, LOGIN_WINDOW);
        increment(loginIpEmailCounters, pairKey, now, LOGIN_WINDOW);
    }

    public void resetLoginFailure(String ip, String normalizedEmail) {
        String normIp = normalizeIp(ip);
        String pairKey = normIp + "|" + (normalizedEmail != null ? normalizedEmail : "");
        loginIpEmailCounters.remove(pairKey);
    }

    private String normalizeIp(String ip) {
        return (ip == null || ip.isBlank()) ? "unknown" : ip.trim();
    }

    private int getCount(ConcurrentHashMap<String, WindowCounter> map, String key, Instant now, Duration window) {
        WindowCounter wc = map.get(key);
        if (wc == null) {
            return 0;
        }
        synchronized (wc) {
            if (wc.windowStart.plus(window).isBefore(now) || wc.windowStart.plus(window).equals(now)) {
                return 0;
            }
            return wc.count;
        }
    }

    private int increment(ConcurrentHashMap<String, WindowCounter> map, String key, Instant now, Duration window) {
        WindowCounter wc = map.computeIfAbsent(key, k -> new WindowCounter(now));
        synchronized (wc) {
            if (!now.isBefore(wc.windowStart.plus(window))) {
                wc.windowStart = now;
                wc.count = 1;
            } else {
                wc.count++;
            }
            return wc.count;
        }
    }

    private void evictIfNeeded(ConcurrentHashMap<String, WindowCounter> map, Instant now, Duration window) {
        if (map.size() <= MAX_ENTRIES) {
            return;
        }
        for (Map.Entry<String, WindowCounter> entry : map.entrySet()) {
            WindowCounter wc = entry.getValue();
            synchronized (wc) {
                if (!now.isBefore(wc.windowStart.plus(window))) {
                    map.remove(entry.getKey(), wc);
                }
            }
        }
    }

    private static final class WindowCounter {
        Instant windowStart;
        int count;

        WindowCounter(Instant windowStart) {
            this.windowStart = windowStart;
            this.count = 0;
        }
    }
}
