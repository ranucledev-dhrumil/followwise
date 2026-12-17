package com.followwise.ai;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice(assignableTypes = AiController.class)
public class AiExceptionHandler {

    @ExceptionHandler(AiBadRequestException.class)
    public ProblemDetail handleBadRequest(AiBadRequestException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Invalid AI interview request");
        pd.setTitle("Bad Request");
        return pd;
    }

    @ExceptionHandler(AiRateLimitException.class)
    public ProblemDetail handleRateLimit(AiRateLimitException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, "Too many AI interview requests");
        pd.setTitle("Too Many Requests");
        return pd;
    }

    @ExceptionHandler(AiUnavailableException.class)
    public ProblemDetail handleUnavailable(AiUnavailableException ex) {
        ProblemDetail pd = ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, "AI interview service is temporarily unavailable");
        pd.setTitle("Service Unavailable");
        return pd;
    }
}
