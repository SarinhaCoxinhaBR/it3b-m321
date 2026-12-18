# Relay: Chat-App aus M321 (Klasse IT3b)

**Relay** ist das Lernprojekt zum Modul **M321 Verteilte Systeme / Microservices**: eine
Chat-Anwendung aus mehreren Services, die über eine Message Queue miteinander reden und mit
docker-compose gestartet werden.

## Für Lernende: so startest du

1. Dieses Repository **forken** (Button «Fork» oben rechts).
2. Deinen Fork klonen:
   ```bash
   git clone https://github.com/<dein-benutzername>/it3b-m321.git
   cd it3b-m321
   ```
3. Voraussetzungen installieren: **Java 21**, **Maven**, **Docker Desktop**, **Git**.
4. Lokale Umgebungsdatei anlegen und die Werte anpassen:
   ```bash
   cp .env.example .env
   ```
5. Die Planung lesen (siehe unten) — erst verstehen, dann programmieren.

Alle Aufgaben werden in **deinem Fork** gelöst. Das Original-Repository bleibt die Referenz.

## Chat-App starten

Dafür reicht Docker. Im Wurzelverzeichnis des Klons:

```bash
cp .env.example .env
docker compose up -d --build
```

Danach läuft die App unter <http://localhost:8080>.

Java, Maven und Node müssen dafür nicht installiert sein: Jeder Dienst wird in seinem eigenen
Image gebaut, die Oberfläche im Image des Gateways. Java 21 und Maven braucht nur, wer die
Java-Tests startet (`mvn clean test`), Node 24 nur für die Tests der Oberfläche (`npm test`).

## Bauen, testen, starten

```bash
mvn clean test                   # alle Java-Tests, PostgreSQL und RabbitMQ kommen per Testcontainers
(cd web-ui && npm ci && npm test) # alle Tests der Chat-Oberfläche
docker compose up -d --build     # alle Dienste im Netz chat-net, die App läuft unter http://localhost:8080
scripts/scenarios.sh all         # Szenarien S1 bis S8 des batch-writer, löscht das Datenbank-Volume
scripts/scenarios.sh live        # Szenarien S1 bis S8 der Live-Zustellung, löscht das Datenbank-Volume
scripts/scenarios.sh ui          # Prüfungen der Chat-Oberfläche am Gateway, löscht das Datenbank-Volume
```

Die Chat-App im Browser öffnen: <http://localhost:8080>. Für einen Chat zu zweit ein zweites
Fenster öffnen, in jedem einen Namen eingeben und denselben Raum wählen.

Einem Raum live zuhören, von innen aus dem Netz `chat-net`:

```bash
docker run --rm --network chat-net curlimages/curl:8.10.1 -sN \
  "http://chat-service:8080/stream?roomId=3f2b1c4e-0000-0000-0000-000000000001"
```

Nur das Gateway veröffentlicht einen Port auf den Host: `8080`, und nur für den eigenen Computer.
Alle anderen Dienste sind von aussen nicht erreichbar. Nachsehen, was gespeichert ist, geht
deshalb von innen:

```bash
docker compose exec postgres psql -U chat -d chat -c "SELECT count(*) FROM message"
docker compose exec rabbitmq rabbitmqctl list_queues name messages consumers
```

## Was gebaut wird

| Baustein | Technologie | Aufgabe | Stand |
|---|---|---|---|
| chat-service | Spring Boot 3, Java 21 | Nimmt Nachrichten per `POST /messages` an, legt sie auf Queue und Fanout-Exchange. Stellt sie per `GET /stream?roomId=…` (Server-Sent Events) sofort allen Clients des Raums zu, über eine eigene Queue pro Instanz, mit Nachholen per `Last-Event-ID`. Liest für `GET /messages?roomId=…` den Verlauf eines Raums aus der Datenbank, die letzten 50 Nachrichten | vorhanden |
| rabbitmq | RabbitMQ 3.13 | Message Queue zwischen den Services | vorhanden |
| batch-writer | Spring Boot 3, Java 21 | Einziger Schreiber in die Datenbank: liest `chat.persist`, schreibt gebündelt (500 Nachrichten oder 200 ms) in einer Transaktion. Fehlt die Datenbank, nach 5 Versuchen zurück in die Queue | vorhanden |
| postgres | PostgreSQL 16 | Speichert den Chat-Verlauf in der Tabelle `message` | vorhanden |
| gateway | nginx 1.28 | Einziger Dienst mit einem Port nach aussen (`8080`). Liefert die Chat-Oberfläche aus und leitet `POST /messages`, `GET /messages` und `GET /stream` an den chat-service weiter, den Stream ohne Puffer | vorhanden |
| web-ui | React 19, TypeScript, Vite | Die Chat-Oberfläche im Browser: Raum wählen, Verlauf des Raums sehen, Nachricht senden, Nachrichten live anzeigen. Wird im Image des Gateways gebaut | vorhanden |
| keycloak | Keycloak | Login (OIDC) | folgt |

Alles unterhalb des Gateways läuft in einem internen Docker-Netzwerk und ist von aussen nicht
erreichbar.

## Dokumente

- [`PLANUNG.md`](PLANUNG.md) — Auftrag, Stack, Architektur, Nachrichtenfluss, Queues, Datenmodell,
  Umsetzungsreihenfolge. Das ist die Grundlage für alles Weitere.
- [`docs/design/2026-08-28-chat-app-planung.html`](docs/design/2026-08-28-chat-app-planung.html)
  — grafische Fassung der Planung, lokal im Browser öffnen.
- [`docs/plan-chat-service.md`](docs/plan-chat-service.md) — Schritt-für-Schritt-Plan, nach dem
  der `chat-service` gebaut wurde. Jeder Schritt mit Test.
- [`docs/spec-batch-writer.md`](docs/spec-batch-writer.md): Spezifikation des `batch-writer`.
  Vertrag mit dem chat-service, Verhalten in jedem Fehlerfall, Datenmodell, Abnahmekriterien.
- [`docs/plan-batch-writer.md`](docs/plan-batch-writer.md): Umsetzungsplan des `batch-writer`,
  ein Task pro Commit, jeder mit Test.
- [`docs/spec-live-zustellung.md`](docs/spec-live-zustellung.md): Spezifikation der
  Live-Zustellung. Vertrag am Exchange und am Stream, Verhalten in jedem Szenario, Queues,
  Abnahmekriterien.
- [`docs/plan-live-zustellung.md`](docs/plan-live-zustellung.md): Umsetzungsplan der
  Live-Zustellung, ein Schritt pro Commit, jeder mit Auftrag an die KI und Test.
- [`docs/spec-chat-oberflaeche.md`](docs/spec-chat-oberflaeche.md): Spezifikation der
  Chat-Oberfläche und des Gateways.
- [`docs/plan-chat-oberflaeche.md`](docs/plan-chat-oberflaeche.md): Umsetzungsplan der
  Chat-Oberfläche, ein Schritt pro Commit, jeder mit Auftrag an die KI, Test und den Fragen
  vor dem Commit.
- [`CLAUDE.md`](CLAUDE.md) — Codestil-Regeln für dieses Projekt. Gelten auch für dich.
- [`docs/flipchart-chat-app.png`](docs/flipchart-chat-app.png) — das Flipchart aus der Lektion,
  von dem die Planung ausgeht.

## Codestil, kurz

Der Massstab ist: **kann eine lernende Person jede Zeile vorlesen und sagen, was sie tut?**

- Eine Anweisung pro Zeile, Zwischenresultate in benannte Variablen.
- `for`-Schleife statt Stream, `if` statt verschachteltem Ternary.
- Sprechende Namen in ganzen Wörtern.
- Über jeder Methode ein bis zwei Sätze: was sie tut und warum es sie gibt.
- Kommentare auf Deutsch, als Erklärung an eine Mitlernende.

Die vollständigen Regeln stehen in [`CLAUDE.md`](CLAUDE.md).
