package com.followwise.ai;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

final class AiHttpSupport {

    private static final Logger log = LoggerFactory.getLogger(AiHttpSupport.class);
    private static final int MAX_REASON_LEN = 300;

    static final String SYSTEM_PROMPT = buildSystemPrompt();

    private static String buildSystemPrompt() {
        String schemaJson = "";
        try (InputStream is = AiHttpSupport.class.getResourceAsStream("/appdefinition/app-definition-v1.schema.json")) {
            if (is != null) {
                schemaJson = new String(is.readAllBytes(), StandardCharsets.UTF_8);
            }
        } catch (Exception ignored) {
        }
        return """
                You are a configuration assistant for FollowWise. Output ONLY valid JSON with this exact shape:
                {"followUpQuestions":["..."],"definition":{...}}
                Never include markdown fences or prose outside the JSON object.

                SEMANTIC RULES FOR "definition" (all enforced strictly):
                - Root: schemaVersion=1, template="custom" (or lowercase slug ^[a-z][a-z0-9_-]{1,40}$), name (1..100 chars), currency (3-letter ISO, e.g. "USD"), timezone (valid IANA, e.g. "America/New_York"), optional ledgerMode: "charges" (rent, tuition, invoices, fees), "payroll" (employee compensation/reimbursements), or "hidden" (non-financial tracking such as HR rosters, document collection, or onboarding without payments), optional icon: one of "building", "file-text", "graduation-cap", "users", "briefcase", "wallet", "calendar", "sparkles", "folder", "shield" (pick the best match for the business).
                - partyTypes (at least 1) & recordTypes: unique id per type and per field; archived=false; valid field types: text, email, phone, integer, money, date, select (must have non-empty options[{id,label,archived}]), party_ref, record_ref (must have valid target).
                - chargeSchedules: partyType must exist; amountSource="field" requires amountField of type money (or "fixed" requires amountCents); kind="recurring" forbids graceDays and requires dueDaySource="field" (dueDayField of type integer, NO dueDay) or "fixed" (dueDay, NO dueDayField).
                - documentChecklists: partyType must exist; unique item ids.
                - reminderRules: partyType must exist; exact (trigger, recipient, offsetDays, messageKey) combinations:
                  * charge.due + party: offsetDays<0 => "charge_reminder_before", 0 => "charge_reminder_due", >0 => "charge_reminder_late"
                  * charge.overdue + owner (0..90) => "charge_overdue_owner"
                  * document.due + party: offsetDays<0 => "doc_reminder_before", 0 => "doc_reminder_due", >0 => "doc_reminder_late"
                  * document.due + owner (>0) => "doc_overdue_owner"
                  * document.expiry + party (<0) => "doc_expiry_reminder"
                  * lease.end + owner (<0, requires dateField of type date) => "lease_ending_owner"
                - widgets: partyType must exist; charge widgets (count_overdue_charges, sum_overdue_charges, sum_expected_period, sum_collected_period) require non-empty chargeSchedules; doc widgets (count_overdue_docs, list_missing_docs, list_expiring_docs, completion_pct_by_party) require non-empty documentChecklists.

                COMPACT VALID EXAMPLE:
                {"followUpQuestions":["Do you charge monthly or per session?"],"definition":{"schemaVersion":1,"template":"custom","name":"Studio Tracker","currency":"USD","timezone":"America/New_York","partyTypes":[{"id":"student","label":"Student","archived":false,"fields":[{"id":"name","label":"Full Name","type":"text","required":true},{"id":"email","label":"Email","type":"email","required":true},{"id":"monthly_fee","label":"Monthly Fee","type":"money","required":true},{"id":"due_day","label":"Due Day","type":"integer","required":true}]}],"recordTypes":[],"chargeSchedules":[{"id":"monthly_fee","label":"Monthly Fee","kind":"recurring","partyType":"student","amountSource":"field","amountField":"monthly_fee","dueDaySource":"field","dueDayField":"due_day","enabled":true,"archived":false}],"documentChecklists":[],"reminderRules":[{"id":"fee_due","label":"Fee Due","partyType":"student","trigger":"charge.due","offsetDays":0,"recipient":"party","messageKey":"charge_reminder_due","channel":"email","enabled":true,"archived":false}],"widgets":[{"id":"sum_expected","type":"sum_expected_period","partyType":"student","archived":false}]}}

                JSON SCHEMA (app-definition-v1.schema.json):
                """ + schemaJson;
    }

    private final HttpClient httpClient;
    private final JsonMapper jsonMapper;

    AiHttpSupport() {
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(15))
                .build();
        this.jsonMapper = JsonMapper.builder().build();
    }

    JsonMapper jsonMapper() {
        return jsonMapper;
    }

    String buildUserPrompt(AiGenerationPrompt prompt) {
        StringBuilder sb = new StringBuilder();
        sb.append("Business description: ").append(prompt.businessDescription() == null ? "" : prompt.businessDescription());
        if (prompt.answers() != null && !prompt.answers().isEmpty()) {
            sb.append("\nFollow-up answers:");
            for (int i = 0; i < prompt.answers().size(); i++) {
                sb.append("\n").append(i + 1).append(". ").append(prompt.answers().get(i));
            }
        }
        if (prompt.currentDefinitionJson() != null && !prompt.currentDefinitionJson().isBlank()) {
            sb.append("\nCurrent definition JSON to refine:\n").append(prompt.currentDefinitionJson());
        }
        if (prompt.previousValidationErrors() != null && !prompt.previousValidationErrors().isEmpty()) {
            sb.append("\nPrevious output failed schema validation with these errors (fix all of them):");
            for (String err : prompt.previousValidationErrors()) {
                sb.append("\n- ").append(err);
            }
        }
        return sb.toString();
    }

    JsonNode postJson(
            String provider,
            String model,
            String url,
            Map<String, String> headers,
            String bodyJson,
            String secretToRedact
    ) {
        try {
            HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(url))
                    .timeout(Duration.ofSeconds(45))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(bodyJson));
            headers.forEach(builder::header);

            HttpResponse<String> resp = httpClient.send(builder.build(), HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                String reason = extractSanitizedReason(resp.body(), secretToRedact);
                log.warn("AI provider HTTP error: provider={}, model={}, httpStatus={}, reason={}",
                        provider, model, resp.statusCode(), reason);
                throw new AiUnavailableException("AI interview service is temporarily unavailable");
            }
            return jsonMapper.readTree(resp.body());
        } catch (AiUnavailableException e) {
            throw e;
        } catch (Exception e) {
            log.warn("AI provider request failed: provider={}, model={}, error={}",
                    provider, model, e.getClass().getSimpleName());
            throw new AiUnavailableException("AI interview service is temporarily unavailable");
        }
    }

    AiRawResult parseProviderJsonOutput(String rawText) {
        if (rawText == null || rawText.isBlank()) {
            return new AiRawResult(List.of(), "{}");
        }
        String cleaned = stripCodeFences(rawText.trim());
        try {
            JsonNode root = jsonMapper.readTree(cleaned);
            List<String> questions = new ArrayList<>();
            JsonNode qNode = root.get("followUpQuestions");
            if (qNode != null && qNode.isArray()) {
                for (JsonNode q : qNode) {
                    if (q.isString() && !q.asText().isBlank()) {
                        questions.add(q.asText().trim());
                    }
                }
            }
            JsonNode defNode = root.get("definition");
            if (defNode != null && defNode.isObject()) {
                return new AiRawResult(questions, jsonMapper.writeValueAsString(defNode));
            }
            if (root.isObject() && root.has("partyTypes")) {
                return new AiRawResult(questions, jsonMapper.writeValueAsString(root));
            }
            return new AiRawResult(questions, "{}");
        } catch (Exception e) {
            return new AiRawResult(List.of(), "{}");
        }
    }

    private static String stripCodeFences(String text) {
        if (text.startsWith("```")) {
            int firstNewline = text.indexOf('\n');
            if (firstNewline > 0) {
                text = text.substring(firstNewline + 1);
            }
            if (text.endsWith("```")) {
                text = text.substring(0, text.length() - 3);
            }
        }
        return text.trim();
    }

    private String extractSanitizedReason(String body, String secretToRedact) {
        String raw = "";
        if (body != null && !body.isBlank()) {
            try {
                JsonNode root = jsonMapper.readTree(body);
                if (root.has("error")) {
                    JsonNode err = root.get("error");
                    if (err.isObject() && err.hasNonNull("message")) {
                        raw = err.get("message").asText();
                    } else if (err.isString()) {
                        raw = err.asText();
                    }
                } else if (root.hasNonNull("message")) {
                    raw = root.get("message").asText();
                } else {
                    raw = body;
                }
            } catch (Exception ignored) {
                raw = body;
            }
        }
        String sanitized = raw.replace('\r', ' ').replace('\n', ' ').trim();
        if (secretToRedact != null && !secretToRedact.isBlank()) {
            sanitized = sanitized.replace(secretToRedact, "[REDACTED]");
        }
        if (sanitized.length() > MAX_REASON_LEN) {
            return sanitized.substring(0, MAX_REASON_LEN);
        }
        return sanitized.isEmpty() ? "no_detail" : sanitized;
    }
}
