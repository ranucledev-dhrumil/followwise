package com.followwise.outbox;

import com.followwise.AbstractIntegrationTest;
import com.followwise.TestDbHelper;
import com.followwise.email.EmailSender;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.util.ReflectionTestUtils;

import javax.sql.DataSource;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;

class OutboxLastErrorTest extends AbstractIntegrationTest {

    @Autowired private OutboxRepository outboxRepository;
    @Autowired private DataSource dataSource;

    @BeforeEach
    void setUp() {
        TestDbHelper.cleanDatabase(dataSource);
    }

    @Test
    void lastErrorNeverContainsRecipientAddress() {
        String secretRecipient = "private-tenant-secret@example.com";
        EmailSender failingSender = mock(EmailSender.class);
        doThrow(new RuntimeException("550 5.1.1 Recipient address rejected: " + secretRecipient))
                .when(failingSender).send(anyString(), anyString(), anyString());

        OutboxService isolated = new OutboxService(outboxRepository, failingSender);
        ReflectionTestUtils.setField(isolated, "mailDailyCap", 250);

        EmailOutbox item = new EmailOutbox(
                UUID.randomUUID(),
                EmailOutbox.KIND_VERIFY_EMAIL,
                secretRecipient,
                "Verify",
                "Body",
                Instant.now().minusSeconds(10)
        );
        outboxRepository.save(item);

        int processed = isolated.processOutboxBatch();
        assertEquals(1, processed);

        EmailOutbox updated = outboxRepository.findById(item.getId()).orElseThrow();
        assertNotNull(updated.getLastError());
        assertFalse(updated.getLastError().contains(secretRecipient),
                "last_error must not contain recipient email: " + updated.getLastError());
        assertEquals("RuntimeException", updated.getLastError());
    }
}
