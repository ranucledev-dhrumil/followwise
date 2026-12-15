package com.followwise.reminder;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import java.net.URI;

@RestControllerAdvice
public class ReminderExceptionHandler {

    @ExceptionHandler(ReminderBadRequestException.class)
    public ProblemDetail handleBadRequestException(ReminderBadRequestException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Invalid request");
        pd.setTitle("Bad Request");
        return pd;
    }

    @ExceptionHandler(ReminderNotFoundException.class)
    public ProblemDetail handleNotFoundException(ReminderNotFoundException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, "Not found");
        pd.setTitle("Not Found");
        return pd;
    }

    @ExceptionHandler(ReminderConflictException.class)
    public ProblemDetail handleConflictException(ReminderConflictException ex) {
        String detail = switch (ex.getError() != null ? ex.getError() : "") {
            case "stale_version" -> "Version conflict";
            case "app_archived" -> "App is archived";
            case "party_archived" -> "Party is archived";
            default -> "Conflict";
        };
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, detail);
        if (ex.getError() != null) {
            pd.setType(URI.create(ex.getError()));
        }
        pd.setTitle("Conflict");
        if (ex.getCurrentVersion() != null) {
            pd.setProperty("currentVersion", ex.getCurrentVersion());
        }
        return pd;
    }
}
