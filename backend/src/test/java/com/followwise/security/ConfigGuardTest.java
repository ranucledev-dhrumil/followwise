package com.followwise.security;

import org.junit.jupiter.api.Test;

import java.io.StringReader;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Properties;

import static org.junit.jupiter.api.Assertions.*;

class ConfigGuardTest {

    @Test
    void prodProfileHasSafeDefaults() throws Exception {
        Properties base = new Properties();
        base.load(new StringReader(Files.readString(Path.of("src", "main", "resources", "application.properties"))));

        Properties prod = new Properties();
        prod.load(new StringReader(Files.readString(Path.of("src", "main", "resources", "application-prod.properties"))));

        assertEquals("${SIGNUP_INVITE_REQUIRED:true}", base.getProperty("app.auth.signup-invite-required"));
        assertEquals("${MAX_USERS:50}", base.getProperty("app.auth.max-users"));
        assertEquals("${MAIL_HOST:smtp-relay.brevo.com}", base.getProperty("mail.host"));
        assertEquals("${MAIL_PORT:2525}", base.getProperty("mail.port"));
        assertEquals("${MAIL_DAILY_CAP:250}", base.getProperty("mail.daily-cap"));
        assertEquals("${REMINDERS_ENABLED:false}", base.getProperty("app.reminders-enabled"));

        assertEquals("false", prod.getProperty("springdoc.swagger-ui.enabled"));
        assertEquals("false", prod.getProperty("springdoc.api-docs.enabled"));
    }
}
