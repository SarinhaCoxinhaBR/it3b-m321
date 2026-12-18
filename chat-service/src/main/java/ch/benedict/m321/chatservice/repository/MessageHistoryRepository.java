package ch.benedict.m321.chatservice.repository;

import ch.benedict.m321.chatservice.dto.ChatMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

/**
 * Liest den Verlauf eines Raums aus der Tabelle message.
 *
 * Die Tabelle gehört dem batch-writer: Er legt sie an und schreibt hinein. Der
 * chat-service liest nur. Darum steht hier ein einziges SELECT und kein INSERT.
 *
 * Die Verbindung zur Datenbank entsteht erst bei der ersten Abfrage. Der
 * chat-service startet deshalb auch ohne Datenbank, und Senden und
 * Live-Zustellung laufen ohne sie weiter.
 */
@Repository
@RequiredArgsConstructor
public class MessageHistoryRepository {

    /** So viele Nachrichten bekommt die Oberfläche beim Öffnen eines Raums höchstens. */
    public static final int HISTORY_LIMIT = 50;

    /**
     * Die neusten zuerst, damit LIMIT die letzten Nachrichten behält und nicht
     * die ersten. Auf genau diese Abfrage passt der Index
     * idx_message_room_sent_at (docs/spec-batch-writer.md 4.2).
     */
    private static final String SELECT_LATEST = """
            SELECT id, room_id, sender_id, sender_name, content, sent_at
            FROM message
            WHERE room_id = ?
            ORDER BY sent_at DESC
            LIMIT ?
            """;

    private final JdbcTemplate jdbcTemplate;

    /**
     * Gibt die letzten 50 Nachrichten eines Raums zurück, die älteste zuerst.
     *
     * Die Datenbank liefert die neuste zuerst (siehe SELECT_LATEST). Die
     * Oberfläche zeigt die älteste zuoberst, darum wird die Liste umgedreht.
     */
    public List<ChatMessage> findLatest(UUID roomId) {
        List<ChatMessage> messages = jdbcTemplate.query(SELECT_LATEST, this::mapRow, roomId, HISTORY_LIMIT);
        Collections.reverse(messages);
        return messages;
    }

    /**
     * Macht aus einer Zeile der Tabelle eine Nachricht. JdbcTemplate ruft
     * diese Methode für jede gefundene Zeile ein Mal auf.
     */
    private ChatMessage mapRow(ResultSet row, int rowNumber) throws SQLException {
        UUID id = row.getObject("id", UUID.class);
        UUID roomId = row.getObject("room_id", UUID.class);
        String senderId = row.getString("sender_id");
        String senderName = row.getString("sender_name");
        String content = row.getString("content");
        // TIMESTAMPTZ kommt als Zeit mit Zeitzone. Die Nachricht trägt wie im
        // Stream einen Instant, also einen Zeitpunkt ohne Zeitzone.
        OffsetDateTime sentAtWithOffset = row.getObject("sent_at", OffsetDateTime.class);
        Instant sentAt = sentAtWithOffset.toInstant();
        return new ChatMessage(id, roomId, senderId, senderName, content, sentAt);
    }
}
