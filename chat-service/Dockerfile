# Stufe 1: bauen
# Der Build-Kontext ist das Projekt-Wurzelverzeichnis, weil das Modul
# das Eltern-POM braucht.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
COPY pom.xml .
COPY chat-service/pom.xml chat-service/pom.xml
# Maven liest beim Bauen alle Module aus dem Eltern-POM, auch die, die
# hier nicht gebaut werden. Darum braucht es auch das POM des batch-writer.
COPY batch-writer/pom.xml batch-writer/pom.xml
COPY chat-service/src chat-service/src
# Tests werden hier übersprungen: Testcontainers bräuchte einen Docker-Daemon
# INNERHALB des Builds. Getestet wird vorher mit "mvn test".
RUN mvn -q -pl chat-service -am package -DskipTests

# Stufe 2: laufen
FROM eclipse-temurin:21-jre
# Eigener Benutzer ohne Root-Rechte, gleich wie beim batch-writer. Der Dienst
# braucht keine, und ein Fehler im Code bekommt so auch keine.
RUN groupadd --system app && useradd --system --gid app app
WORKDIR /app
COPY --from=build /build/chat-service/target/chat-service-0.1.0-SNAPSHOT.jar app.jar
USER app
# EXPOSE dokumentiert den Port nur. Veröffentlicht wird er NICHT —
# siehe docker-compose.yml, dort steht bewusst kein ports:-Eintrag.
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
