package ch.benedict.m321.chatservice.controller;

import ch.benedict.m321.chatservice.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Der chat-service ohne Datenbank: Er startet trotzdem, der Verlauf antwortet
 * ehrlich mit 503, und Senden geht weiter.
 *
 * Die Adresse der Datenbank zeigt auf Port 1. Dort hört niemand, das ist
 * dasselbe wie eine gestoppte Datenbank.
 */
@SpringBootTest(properties = "spring.datasource.url=jdbc:postgresql://localhost:1/chat")
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
class MessageHistoryWithoutDatabaseIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    /** GET /messages antwortet mit 503 und nicht mit 500. */
    @Test
    void answersWithServiceUnavailableWithoutDatabase() throws Exception {
        mockMvc.perform(get("/messages").param("roomId", "3f2b1c4e-0000-0000-0000-000000000001"))
                .andExpect(status().isServiceUnavailable());
    }

    /** Senden braucht die Datenbank nicht: POST /messages ergibt weiterhin 202. */
    @Test
    void stillAcceptsMessagesWithoutDatabase() throws Exception {
        String requestBody = """
                {
                  "roomId": "3f2b1c4e-0000-0000-0000-000000000001",
                  "senderId": "anna",
                  "senderName": "Anna Muster",
                  "content": "Hallo ohne Datenbank"
                }
                """;

        mockMvc.perform(post("/messages")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(requestBody))
                .andExpect(status().isAccepted());
    }
}
