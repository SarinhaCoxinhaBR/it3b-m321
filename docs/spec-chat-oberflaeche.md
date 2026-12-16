# Spezifikation: Chat-Oberfläche (Bewertung 3)

Relay, die Chat-App aus Modul M321 · Klasse IT3b

Ziel: Chat-Oberfläche über localhost: Raum wählen, Nachricht senden, Nachrichten live sehen, nach
einem Verbindungsabbruch weiterlesen, Fehlschlag beim Senden.

Massstab: Eine Mitschülerin könnte die Oberfläche und das Gateway allein aus dieser Spezifikation
bauen.

## 0 Entscheidungen (16.12.2026)

| Frage | Entscheidung | Warum |
|---|---|---|
| Auftrag der Lehrperson | Liegt nicht vor. Grundlage sind die Fälle S1, S4, S5, S6 und S7 aus dem grill-me-Skill der Lehrperson. S2 und S3 sind unbekannt | – |
| Gateway | nginx im Ordner `gateway/`, einziger Dienst mit einem Port nach aussen | Es liefert statische Dateien aus und braucht weniger Code und Text |
| Oberfläche | React, TypeScript und Vite im Ordner `web-ui/` | Bei React hat die Oberfläche einen Zustand, der sich ständig ändert. Bei TypeScript fallen Tippfehler schneller auf und nicht erst im Browser. Vite ist für die Übersetzung von TypeScript und JSX |

## 1 Vertrag

### 1.1 Was der Browser von aussen erreicht

- Adresse der App: `http://localhost:8080`.
- Dienst mit dem Port nach aussen: `gateway` (`docker-compose.yml`). In `docker-compose.yml` darf
  nur ein `ports:`-Eintrag stehen, und zwar der des Gateways.
- Pfade: `/` für die Oberfläche, `/messages` zum Senden, `/stream` für den Stream.

### 1.2 Was das Gateway nach innen weitergibt

Das Gateway leitet an den Dienst `chat-service` auf Port 8080 weiter, und die Anfrage ändert sich
nicht.

### 1.3 Was die Oberfläche sendet

Die vier Felder von `POST /messages`:

- `roomId`: Wert aus dem gewählten Raum.
- `senderId`: Sein Wert kommt von einer zufällig generierten ID.
- `senderName`: vom Nutzer eingegeben.
- `content`: der Text, den der Nutzer eintippt.

Die Antworten des Servers:

- `202`: accepted, die Nachricht ist angekommen.
- `400`: eine ungültige Anfrage.
- `503`: Der Server oder ein abhängiger Dienst ist nicht erreichbar.

Die Oberfläche behandelt nur den Statuscode `202` als erfolgreich gesendet. Bei allen anderen Codes
zeigt sie eine generische Fehlermeldung an und behält den eingegebenen Text im Eingabefeld. Der
Server prüft den Text trotzdem auch selbst, weil Client-Validierung nie vertrauenswürdig ist.

### 1.4 Was die Oberfläche empfängt

- `id:` ist die Nachrichten-ID. Der Browser merkt sie sich für den Reconnect-Header `Last-Event-ID`.
- `data:` ist die Nutzlast: das JSON mit der Nachricht, das im `onmessage`-Handler ankommt.
- Zeilen, die mit `:` beginnen, sind Kommentare, die der Browser ignoriert.

## 2 Verhalten

### Normalfall

1. `MessageInput`: Klick auf «Senden».
2. `sendMessage`: `POST /messages`.
3. Gateway: leitet weiter.
4. `chat-service`: publiziert.
5. RabbitMQ liefert die Nachricht an den `chat-service`, der sie über das Gateway durch den
   SSE-Stream zum Browser schickt und `onmessage` auslöst.
6. `onmessage`: JSON erhalten.
7. `addMessage`: neue Liste.
8. `MessageList`: neu gezeichnet.

### Die Fälle

- **S1 – Ein Eingang, kein CORS:** CORS kommt, wenn Protokoll, Host oder Port der Anfrage von denen
  der Seite abweichen. Hier trifft das nicht zu, weil Seite und API-Requests denselben Ursprung
  haben: Das Frontend wird vom Gateway geladen, und die Requests gehen an dasselbe Gateway.
- **S4 – Raumwechsel:** Beim Löschen des alten Bauteils ruft React direkt die Aufräum-Funktion des
  `useEffect` auf. Das ist die Funktion, die den Stream schliesst. Wenn der Stream offen bliebe,
  würden Nachrichten aus «Allgemein» fälschlicherweise in «Technik» erscheinen. Beim Wechsel
  verschwinden die alten Nachrichten, weil React das alte Bauteil durch ein neues mit leerer Liste
  ersetzt.
- **S5 – Neuverbindung:** Nach einem Abbruch ist der Browser noch im Connecting und versucht selber,
  die Verbindung zu erstellen. Bei `410` gibt der Browser auf und schliesst den Stream, worauf unser
  Code über `setTimeout` einen neuen Stream ohne ID öffnet. Ein neues `EventSource`-Objekt ist
  frisch: Es hat keine Historie. `addMessage` erkennt eine bereits angezeigte Nachricht an ihrer ID
  und ignoriert sie.
- **Stream hinter dem Proxy:** Ohne `proxy_buffering off` bleiben die Nachrichten im Gateway hängen.
  Ohne Puffer geht jede Zeile direkt in den Browser. Ohne Variable und `resolver` merkt sich nginx
  die IP-Adresse des Containers nur beim Start.
- **S6 – Fremder Text:** Schickt jemand `<b>fett</b>`, sehen die anderen exakt diesen Text auf dem
  Bildschirm, weil React alles, was in geschweiften Klammern steht, direkt als reinen Text behandelt
  und nicht als HTML.
- **S7 – Senden schlägt fehl:** Der Text bleibt im Eingabefeld, weil `setText("")` im Fehlerfall
  (else-Zweig) bewusst nicht aufgerufen wird. Ohne `event.preventDefault()` würde der Browser das
  Formular auf die klassische Art absenden.
- **S2 und S3:** unbekannt, weil der Auftrag fehlt. Nachtragen, sobald er vorliegt.

## 3 Bausteine

| Baustein | Ordner | Aufgabe |
|---|---|---|
| Gateway | `gateway/` | Enthält nginx, das die Requests an den `chat-service` weiterleitet und Port 8080 veröffentlicht |
| Oberfläche | `web-ui/` | Das React-Frontend mit der Chat-Oberfläche |
| chat-service | `chat-service/` | Für die Oberfläche wurde nichts geändert, die Schnittstelle aus Bewertung 2 reicht. Nach dem Tag `bewertung-2` kamen nur die Korrekturen vom 15.12. dazu (`400` bei zu langem Absender, Kommentar `connected`, `connection-timeout` 3 s, Grenzen 750/250) |

Die UUIDs der Räume sind fest im Quellcode in `rooms.ts` hart codiert. Nach dem Neuladen sind Name
und `senderId` noch da (sie liegen im `sessionStorage`), der gewählte Raum und die Nachrichten sind
weg (React-State, beim Start leer).

## 4 Abnahmekriterien

| Fall | Befehl | Erwartet |
|---|---|---|
| S1 | `scripts/scenarios.sh ui-s1` | `BESTANDEN` |
| Stream hinter dem Proxy | `scripts/scenarios.sh ui-stream` | `BESTANDEN` |
| S4 | `npm test` in `web-ui` | alle Tests grün |
| S5 | `scripts/scenarios.sh ui-s5` | `BESTANDEN` |
| S6 | `npm test` in `web-ui` | alle Tests grün |
| S7 | `scripts/scenarios.sh ui-s7` | `BESTANDEN` |

## Offene Punkte

- **Verlauf:** Alte Nachrichten sieht man nicht, weil der SSE-Stream erst ab dem
  Verbindungszeitpunkt neue Nachrichten liefert und die Liste beim Raumwechsel leer startet.
- **Login:** Ohne Login kann jeder jeden Namen eingeben. Es gibt keine Kontrolle, ob der Name
  wirklich der Person gehört.
- **S2 und S3** fehlen, bis der Auftrag vorliegt.
