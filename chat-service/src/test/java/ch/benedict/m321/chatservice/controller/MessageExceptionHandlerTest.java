package ch.benedict.m321.chatservice.controller;

import org.junit.jupiter.api.Test;
import org.springframework.amqp.AmqpException;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.ResponseEntity;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;

/**
 * Ist RabbitMQ nicht erreichbar, darf der Benutzer keine 500 sehen und
 * schon gar kein stilles "ok". 503 heisst: nimm es nochmal, später.
 */
class MessageExceptionHandlerTest {

    /** Ein Broker-Fehler wird zu 503 mit einer Meldung im Body. */
    @Test
    void answersWithServiceUnavailable() {
        MessageExceptionHandler handler = new MessageExceptionHandler();
        AmqpException exception = new AmqpException("Broker nicht erreichbar");

        ResponseEntity<String> response = handler.handleBrokerNotAvailable(exception);

        assertEquals(503, response.getStatusCode().value());
        assertNotNull(response.getBody());
    }

    /** Auch ein Fehler der Datenbank wird zu 503 mit einer Meldung im Body. */
    @Test
    void answersWithServiceUnavailableWhenTheDatabaseFails() {
        MessageExceptionHandler handler = new MessageExceptionHandler();
        DataAccessException exception = new DataAccessResourceFailureException("Datenbank nicht erreichbar");

        ResponseEntity<String> response = handler.handleDatabaseNotAvailable(exception);

        assertEquals(503, response.getStatusCode().value());
        assertNotNull(response.getBody());
    }
}
