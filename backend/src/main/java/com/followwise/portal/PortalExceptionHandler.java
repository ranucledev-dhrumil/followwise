package com.followwise.portal;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.net.URI;

@RestControllerAdvice
public class PortalExceptionHandler {

    @ExceptionHandler(PortalNotFoundException.class)
    public ProblemDetail handleNotFound(PortalNotFoundException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Not found");
        pd.setTitle("Not Found");
        return pd;
    }

    @ExceptionHandler(PortalBadRequestException.class)
    public ProblemDetail handleBadRequest(PortalBadRequestException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Invalid request");
        pd.setTitle("Bad Request");
        return pd;
    }

    @ExceptionHandler(PortalConflictException.class)
    public ProblemDetail handleConflict(PortalConflictException ex) {
        String detail = switch (ex.getConflictType() != null ? ex.getConflictType() : "") {
            case "app_archived" -> "App is archived";
            case "party_archived" -> "Party is archived";
            case "invalid_state" -> "Document request is not accepting uploads";
            default -> "Conflict";
        };
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, detail);
        if (ex.getConflictType() != null) {
            pd.setType(URI.create(ex.getConflictType()));
        }
        pd.setTitle("Conflict");
        return pd;
    }
}
