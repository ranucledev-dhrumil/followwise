package com.followwise.security;

import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertTrue;

class ErrorTextGuardTest {

    @Test
    void noExceptionMessageBuiltFromParameters() throws Exception {
        Path mainJavaRoot = Path.of("src", "main", "java");
        Pattern badThrow = Pattern.compile(
                "throw\\s+new\\s+\\w*(BadRequest|Forbidden|NotFound|Unauthorized|Conflict)\\w*Exception\\s*\\([^;]*(\\+|String\\.format)");

        List<String> violations = new ArrayList<>();
        try (Stream<Path> walk = Files.walk(mainJavaRoot)) {
            for (Path p : walk.filter(f -> f.toString().endsWith(".java")).toList()) {
                String content = Files.readString(p);
                Matcher m = badThrow.matcher(content);
                while (m.find()) {
                    if (!m.group(0).contains("StorageFileNotFoundException")) {
                        violations.add(p.getFileName() + ": " + m.group(0).replaceAll("\\s+", " "));
                    }
                }
            }
        }

        assertTrue(violations.isEmpty(),
                "Exception messages built from parameters/concatenation: " + String.join("; ", violations));
    }

    @Test
    void noRawExceptionMessageReachesResponses() throws Exception {
        Path mainJavaRoot = Path.of("src", "main", "java");
        Pattern getMsg = Pattern.compile("\\b\\w+\\.getMessage\\(\\)");

        List<String> violations = new ArrayList<>();
        try (Stream<Path> walk = Files.walk(mainJavaRoot)) {
            for (Path p : walk.filter(f -> f.toString().endsWith("ExceptionHandler.java")).toList()) {
                String content = Files.readString(p);
                Matcher m = getMsg.matcher(content);
                while (m.find()) {
                    violations.add(p.getFileName() + ": " + m.group(0));
                }
            }
        }

        assertTrue(violations.isEmpty(),
                "ExceptionHandler copies getMessage() into HTTP responses: " + String.join("; ", violations));
    }
}
