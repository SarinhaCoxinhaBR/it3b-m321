package ch.benedict.m321.chatservice.controller;

import ch.benedict.m321.chatservice.PostgresTestConfiguration;
import ch.benedict.m321.chatservice.TestcontainersConfiguration;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Der Verlauf eines Raums (S2), einmal ganz durch: Zeilen in der Tabelle,
 * GET /messages, JSON heraus.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import({TestcontainersConfiguration.class, PostgresTestConfiguration.class})
class MessageHistoryIntegrationTest {

    /**
     * Dieselbe Tabelle wie in batch-writer/src/main/resources/schema.sql. Im
     * Betrieb legt der batch-writer sie an, im Test fehlt er.
     */
    private static final String CREATE_TABLE = """
            CREATE TABLE IF NOT EXISTS message (
                id          UUID         PRIMARY KEY,
                room_id     UUID         NOT NULL,
                sender_id   VARCHAR(255) NOT NULL,
                sender_name VARCHAR(255) NOT NULL,
                content     TEXT         NOT NULL,
                sent_at     TIMESTAMPTZ  NOT NULL
            )
            """;

    private static final String INSERT_MESSAGE = """
            INSERT INTO message (id, room_id, sender_id, sender_name, content, sent_at)
            VALUES (?, ?, ?, ?, ?, ?)
            """;

    /** Ab diesem Zeitpunkt zählen die Tests die Sendezeiten hoch. */
    private static final Instant FIRST_SENT_AT = Instant.parse("2026-12-18T08:00:00Z");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    /** Vor jedem Test steht die Tabelle da. Jeder Test nimmt einen eigenen Raum. */
    @BeforeEach
    void createTable() {
        jdbcTemplate.execute(CREATE_TABLE);
    }

    /** Schreibt eine Nachricht so in die Tabelle, wie es der batch-writer tut. */
    private void insertMessage(UUID roomId, String content, Instant sentAt) {
        UUID id = UUID.randomUUID();
        OffsetDateTime sentAtWithOffset = sentAt.atOffset(ZoneOffset.UTC);
        jdbcTemplate.update(INSERT_MESSAGE, id, roomId, "anna", "Anna Muster", content, sentAtWithOffset);
    }

    /** S2: Die älteste Nachricht kommt zuerst, jede mit Absender und Zeit. */
    @Test
    void returnsTheHistoryOfTheRoomOldestFirst() throws Exception {
        UUID roomId = UUID.randomUUID();
        // Absichtlich nicht in der Reihenfolge der Sendezeit eingefügt.
        insertMessage(roomId, "zweite", FIRST_SENT_AT.plusSeconds(60));
        insertMessage(roomId, "erste", FIRST_SENT_AT);
        insertMessage(roomId, "dritte", FIRST_SENT_AT.plusSeconds(120));
        String roomIdText = roomId.toString();

        mockMvc.perform(get("/messages").param("roomId", roomIdText))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].content").value("erste"))
                .andExpect(jsonPath("$[1].content").value("zweite"))
                .andExpect(jsonPath("$[2].content").value("dritte"))
                .andExpect(jsonPath("$[0].roomId").value(roomIdText))
                .andExpect(jsonPath("$[0].senderId").value("anna"))
                .andExpect(jsonPath("$[0].senderName").value("Anna Muster"))
                .andExpect(jsonPath("$[0].sentAt").value("2026-12-18T08:00:00Z"));
    }

    /** Nachrichten eines anderen Raums gehören nicht in den Verlauf. */
    @Test
    void leavesOutMessagesOfOtherRooms() throws Exception {
        UUID roomId = UUID.randomUUID();
        UUID otherRoomId = UUID.randomUUID();
        insertMessage(roomId, "hier", FIRST_SENT_AT);
        insertMessage(otherRoomId, "woanders", FIRST_SENT_AT);
        String roomIdText = roomId.toString();

        mockMvc.perform(get("/messages").param("roomId", roomIdText))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].content").value("hier"));
    }

    /** Bei 55 Nachrichten kommen die letzten 50, nicht die ersten. */
    @Test
    void returnsOnlyTheLatestFiftyMessages() throws Exception {
        UUID roomId = UUID.randomUUID();
        for (int i = 1; i <= 55; i++) {
            Instant sentAt = FIRST_SENT_AT.plusSeconds(i);
            insertMessage(roomId, "nachricht-" + i, sentAt);
        }
        String roomIdText = roomId.toString();

        mockMvc.perform(get("/messages").param("roomId", roomIdText))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(50))
                .andExpect(jsonPath("$[0].content").value("nachricht-6"))
                .andExpect(jsonPath("$[49].content").value("nachricht-55"));
    }

    /** Ein Raum ohne Nachrichten ergibt eine leere Liste und keinen Fehler. */
    @Test
    void returnsAnEmptyListForARoomWithoutMessages() throws Exception {
        String roomIdText = UUID.randomUUID().toString();

        mockMvc.perform(get("/messages").param("roomId", roomIdText))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    /** Eine roomId, die keine UUID ist, wird mit 400 abgelehnt. */
    @Test
    void rejectsARoomIdThatIsNoUuid() throws Exception {
        mockMvc.perform(get("/messages").param("roomId", "allgemein"))
                .andExpect(status().isBadRequest());
    }
}
