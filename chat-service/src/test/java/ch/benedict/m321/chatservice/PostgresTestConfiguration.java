package ch.benedict.m321.chatservice;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Ein echtes PostgreSQL für die Tests des Verlaufs.
 *
 * Nur die Tests, die den Verlauf lesen, importieren diese Konfiguration. Alle
 * anderen laufen ohne Datenbank und zeigen damit nebenbei, dass der
 * chat-service sie zum Senden und Zustellen nicht braucht.
 */
@TestConfiguration(proxyBeanMethods = false)
public class PostgresTestConfiguration {

    /**
     * Dasselbe Image wie in docker-compose.yml. ServiceConnection richtet
     * Adresse, Benutzer und Passwort der DataSource auf diesen Container.
     */
    @Bean
    @ServiceConnection
    public PostgreSQLContainer<?> postgresContainer() {
        DockerImageName image = DockerImageName.parse("postgres:16-alpine");
        return new PostgreSQLContainer<>(image);
    }
}
