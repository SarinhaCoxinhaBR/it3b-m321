package ch.benedict.m321.chatservice.dto;

import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validation;
import jakarta.validation.Validator;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Prüft die Feldregeln der eingehenden Nachricht.
 * Diese Regeln sind die Grenze des Dienstes: was hier durchkommt,
 * gilt danach als gültig.
 */
class SendMessageRequestTest {

    private Validator validator;

    /** Baut einen Validator, wie ihn auch Spring beim Eingang benutzt. */
    @BeforeEach
    void setUp() {
        ValidatorFactory factory = Validation.buildDefaultValidatorFactory();
        this.validator = factory.getValidator();
    }

    /** Eine vollständige Anfrage hat keine einzige Verletzung. */
    @Test
    void acceptsCompleteRequest() {
        SendMessageRequest request = new SendMessageRequest(
                UUID.randomUUID(), "anna", "Anna Muster", "Hallo zusammen");

        Set<ConstraintViolation<SendMessageRequest>> violations = validator.validate(request);

        assertTrue(violations.isEmpty());
    }

    /** Ein Text aus Leerzeichen gilt als leer (@NotBlank). */
    @Test
    void rejectsBlankContent() {
        SendMessageRequest request = new SendMessageRequest(
                UUID.randomUUID(), "anna", "Anna Muster", "   ");

        Set<ConstraintViolation<SendMessageRequest>> violations = validator.validate(request);

        assertEquals(1, violations.size());
    }

    /** Ohne Raum weiss niemand, wohin die Nachricht gehört (@NotNull). */
    @Test
    void rejectsMissingRoomId() {
        SendMessageRequest request = new SendMessageRequest(
                null, "anna", "Anna Muster", "Hallo");

        Set<ConstraintViolation<SendMessageRequest>> violations = validator.validate(request);

        assertEquals(1, violations.size());
    }

    /** Genau 255 Zeichen passen noch in die Spalten der Tabelle message. */
    @Test
    void acceptsSenderWith255Characters() {
        String longestAllowedText = "x".repeat(255);
        SendMessageRequest request = new SendMessageRequest(
                UUID.randomUUID(), longestAllowedText, longestAllowedText, "Hallo");

        Set<ConstraintViolation<SendMessageRequest>> violations = validator.validate(request);

        assertTrue(violations.isEmpty());
    }

    /**
     * 256 Zeichen passen nicht mehr in VARCHAR(255). Ohne diese Regel bekäme
     * der Absender ein 202, und die Nachricht landete trotzdem in chat.dlq.
     */
    @Test
    void rejectsSenderWith256Characters() {
        String tooLongText = "x".repeat(256);
        SendMessageRequest request = new SendMessageRequest(
                UUID.randomUUID(), tooLongText, tooLongText, "Hallo");

        Set<ConstraintViolation<SendMessageRequest>> violations = validator.validate(request);

        assertEquals(2, violations.size());
    }

    /** PostgreSQL kann das NUL-Zeichen in keinem Textfeld speichern. */
    @Test
    void rejectsNulCharacterInEveryTextField() {
        String textWithNul = "vor\0nach";
        SendMessageRequest request = new SendMessageRequest(
                UUID.randomUUID(), textWithNul, textWithNul, textWithNul);

        Set<ConstraintViolation<SendMessageRequest>> violations = validator.validate(request);

        assertEquals(3, violations.size());
    }

    /** Die NUL-Regel darf normale Texte mit Zeilenumbruch und Emoji nicht treffen. */
    @Test
    void acceptsLineBreaksAndEmoji() {
        SendMessageRequest request = new SendMessageRequest(
                UUID.randomUUID(), "zoe", "Zoë", "Grüezi 😀\nzweite Zeile\r\ndritte Zeile");

        Set<ConstraintViolation<SendMessageRequest>> violations = validator.validate(request);

        assertTrue(violations.isEmpty());
    }
}
