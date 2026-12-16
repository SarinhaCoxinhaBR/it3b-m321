package ch.benedict.m321.chatservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.UUID;

/**
 * Was das Gateway an den chat-service schickt.
 *
 * Bewusst OHNE id und ohne Zeitstempel: beides vergibt der Server.
 * Ein Client, der sich seine eigene Nachrichten-ID ausdenken darf,
 * kann fremde Nachrichten überschreiben.
 *
 * Alles, was die Datenbank nicht speichern kann, wird schon hier mit 400
 * abgelehnt. Sonst bekäme der Absender ein 202, alle im Raum sähen die
 * Nachricht, und im gespeicherten Verlauf würde sie trotzdem fehlen.
 *
 * @param roomId     der Raum, in den die Nachricht gehört
 * @param senderId   die sub-Kennung des Absenders aus Keycloak
 * @param senderName der Anzeigename, damit die Historie lesbar bleibt
 * @param content    der Text der Nachricht
 */
public record SendMessageRequest(
        @NotNull UUID roomId,

        @NotBlank
        @Size(max = MAX_SENDER_LENGTH)
        @Pattern(regexp = NO_NUL_CHARACTER)
        String senderId,

        @NotBlank
        @Size(max = MAX_SENDER_LENGTH)
        @Pattern(regexp = NO_NUL_CHARACTER)
        String senderName,

        @NotBlank
        @Pattern(regexp = NO_NUL_CHARACTER)
        String content) {

    /** So lang sind die Spalten sender_id und sender_name: VARCHAR(255). */
    private static final int MAX_SENDER_LENGTH = 255;

    /**
     * Beliebig viele Zeichen, nur nicht das NUL-Zeichen (Zeichen Nummer 0).
     * PostgreSQL kann es in keinem Textfeld speichern.
     */
    private static final String NO_NUL_CHARACTER = "[^\\x00]*";
}
