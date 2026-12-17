package com.followwise.portal;

import com.followwise.document.DocumentDownload;
import com.followwise.document.DocumentVersionResponse;
import com.followwise.document.UploadDocumentResult;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/portal")
public class PortalController {

    private final PortalService portalService;

    public PortalController(PortalService portalService) {
        this.portalService = portalService;
    }

    @GetMapping("/parties")
    public ResponseEntity<List<PortalDtos.PortalPartyItem>> listPortalParties(
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        return ResponseEntity.ok(portalService.listPortalParties(userId));
    }

    @GetMapping("/parties/{partyId}/summary")
    public ResponseEntity<PortalDtos.PortalSummaryResponse> getPortalPartySummary(
            @PathVariable("partyId") UUID partyId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        return ResponseEntity.ok(portalService.getPortalPartySummary(partyId, userId));
    }

    @PostMapping("/parties/{partyId}/documents/{requestId}/upload")
    public ResponseEntity<DocumentVersionResponse> uploadPortalDocument(
            @PathVariable("partyId") UUID partyId,
            @PathVariable("requestId") UUID requestId,
            @RequestHeader(value = "X-Filename", required = false) String xFilenameHeader,
            @RequestBody byte[] body,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        UploadDocumentResult result = portalService.uploadPortalDocument(
                partyId, requestId, userId, body, xFilenameHeader
        );
        if (result.isDuplicate()) {
            return ResponseEntity.ok(result.document());
        }
        return ResponseEntity.status(HttpStatus.CREATED).body(result.document());
    }

    @GetMapping("/parties/{partyId}/documents/{requestId}/versions/{versionId}/download")
    public ResponseEntity<StreamingResponseBody> downloadPortalDocument(
            @PathVariable("partyId") UUID partyId,
            @PathVariable("requestId") UUID requestId,
            @PathVariable("versionId") UUID versionId,
            @AuthenticationPrincipal Jwt jwt
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());
        DocumentDownload download = portalService.downloadPortalDocument(partyId, requestId, versionId, userId);

        ContentDisposition cd = ContentDisposition.attachment()
                .filename(download.filename(), StandardCharsets.UTF_8)
                .build();

        StreamingResponseBody body = outputStream -> {
            try (InputStream in = download.stream()) {
                byte[] buffer = new byte[8192];
                int bytesRead;
                while ((bytesRead = in.read(buffer)) != -1) {
                    outputStream.write(buffer, 0, bytesRead);
                }
                outputStream.flush();
            }
        };

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, cd.toString())
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "private, no-store")
                .contentType(MediaType.parseMediaType(download.contentType()))
                .contentLength(download.sizeBytes())
                .body(body);
    }
}
