# Spezifikation: Chat-Oberfläche (Bewertung 3)

Relay, die Chat-App aus Modul M321 · Klasse IT3b

Ziel: Chat-Oberfläche über localhost: Raum wählen, Verlauf sehen, Nachricht senden, Nachrichten
live sehen, nach einem Verbindungsabbruch weiterlesen, Fehlschlag beim Senden.

Massstab: Eine Mitschülerin könnte die Oberfläche und das Gateway allein aus dieser Spezifikation
bauen.

## 0 Entscheidungen (16.12.2026)

| Frage | Entscheidung | Warum |
|---|---|---|
| Auftrag der Lehrperson | Liegt schriftlich nicht vor. Grundlage sind die Fälle S1, S4, S5, S6 und S7 aus dem grill-me-Skill der Lehrperson. S2 und S3 kamen am 18.12.2026 dazu | – |
| Gateway | nginx im Ordner `gateway/`, einziger Dienst mit einem Port nach aussen | Es liefert statische Dateien aus und braucht weniger Code und Text |
| Oberfläche | React, TypeScript und Vite im Ordner `web-ui/` | Bei React hat die Oberfläche einen Zustand, der sich ständig ändert. Bei TypeScript fallen Tippfehler schneller auf und nicht erst im Browser. Vite ist für die Übersetzung von TypeScript und JSX |

## 1 Vertrag

### 1.1 Was der Browser von aussen erreicht

- Adresse der App: `http://localhost:8080`.
- Dienst mit dem Port nach aussen: `gateway` (`docker-compose.yml`). In `docker-compose.yml` darf
  nur ein `ports:`-Eintrag stehen, und zwar der des Gateways.
- Pfade: `/` für die Oberfläche, `/messages` zum Senden und für den Verlauf, `/stream` für den
  Stream.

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

### 1.5 Der Verlauf (Nachtrag vom 18.12.2026)

Beim Öffnen eines Raums werden gespeicherte Nachrichten aus der Datenbank geladen und angezeigt. Die
Oberfläche holt sie mit `GET /messages?roomId=…`.

- Die älteste Nachricht steht zuoberst.
- Neben dem Absender steht noch der Zeitstempel.
- Der Verlauf lädt höchstens 50 Nachrichten.

Die Abfrage sortiert mit `DESC` wegen `LIMIT 50`: `LIMIT` behält die ersten 50 Zeilen, das sind so
die 50 neusten. Danach dreht der chat-service die Liste um.

Die Antworten des Servers:

- `200`: die Liste der Nachrichten als JSON, mit denselben Feldern wie im Stream.
- `400`: `roomId` fehlt oder ist keine UUID.
- `503`: Die Datenbank ist nicht erreichbar. Senden und Stream laufen trotzdem weiter.

Eine eben gesendete Nachricht kann im Verlauf noch fehlen: Sie liegt noch im Batch des Writers und
wurde noch nicht in die Datenbank geschrieben, weshalb `GET /messages` sie nicht findet.

## 2 Verhalten

### Bildschirm

![Skizze des Bildschirms: vier Varianten der Chat-Oberfläche, hell und dunkel](skizze-chat-oberflaeche.png)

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
- **S2 – Verlauf:** Beim Öffnen des Raums «Allgemein» werden gespeicherte Nachrichten aus der
  Datenbank geladen und angezeigt. Jede Nachricht zeigt Absendername und Inhalt, daneben steht der
  Zeitstempel. Die älteste Nachricht steht zuoberst, und der Verlauf lädt höchstens 50 Nachrichten.
  Der Stream öffnet sofort und wartet nicht auf den Verlauf. Sonst gingen alle Nachrichten verloren,
  die zwischen dem Abschluss des Ladens und dem Öffnen des Streams gesendet werden: Der Verlauf ist
  dann schon abgefragt, und der Stream ist noch nicht verbunden. Steht eine Nachricht im Verlauf und
  kommt sie auch über den Stream, verhindert `if (message.id === newMessage.id) { return messages; }`
  das Duplikat.
- **S3 – Zwei Fenster:** Ben sendet «hoi». Dann wird die Nachricht per RabbitMQ über den SSE-Stream
  verteilt und erscheint sofort in beiden Fenstern, ohne die Seite neu zu laden. Bei Ben wird sie
  rechts als eigene Nachricht angezeigt. Eigene Nachrichten sind rechts und fremde links. Die
  Prüfung nutzt die ID, nicht den Namen: Geben zwei Personen denselben Namen ein, bleibt die fremde
  Nachricht trotzdem links.

## 3 Bausteine

| Baustein | Ordner | Aufgabe |
|---|---|---|
| Gateway | `gateway/` | Enthält nginx, das die Requests an den `chat-service` weiterleitet und Port 8080 veröffentlicht |
| Oberfläche | `web-ui/` | Das React-Frontend mit der Chat-Oberfläche |
| chat-service | `chat-service/` | Senden und Stream sind wie in Bewertung 2. Nach dem Tag `bewertung-2` kamen die Korrekturen vom 15.12. dazu (`400` bei zu langem Absender, Kommentar `connected`, `connection-timeout` 3 s, Grenzen 750/250) und am 18.12. `GET /messages` für den Verlauf: Der chat-service liest dafür aus der Datenbank, schreiben tut weiterhin nur der batch-writer |

Die UUIDs der Räume sind fest im Quellcode in `rooms.ts` hart codiert. Nach dem Neuladen sind Name
und `senderId` noch da (sie liegen im `sessionStorage`), der gewählte Raum und die Nachrichten sind
weg (React-State, beim Start leer). Seit dem 18.12. kommen die Nachrichten nach dem Neuladen aus dem
Verlauf wieder, höchstens 50.

## 4 Abnahmekriterien

| Fall | Befehl | Erwartet |
|---|---|---|
| S1 | `scripts/scenarios.sh ui-s1` | `BESTANDEN` |
| S2 | `scripts/scenarios.sh ui-s2` | `BESTANDEN` |
| S3 | `scripts/scenarios.sh ui-stream` (Nachricht nach höchstens 2 s am Stream) und `npm test` in `web-ui` (nur ein Mal, eigene Nachricht markiert) | `BESTANDEN`, alle Tests grün |
| Stream hinter dem Proxy | `scripts/scenarios.sh ui-stream` | `BESTANDEN` |
| S4 | `npm test` in `web-ui` | alle Tests grün |
| S5 | `scripts/scenarios.sh ui-s5` | `BESTANDEN` |
| S6 | `npm test` in `web-ui` | alle Tests grün |
| S7 | `scripts/scenarios.sh ui-s7` | `BESTANDEN` |

## Offene Punkte

- **Verlauf:** Man sieht nur die letzten 50 Nachrichten, weiter zurück blättern geht nicht. Eine
  eben gesendete Nachricht kann kurz fehlen, solange sie noch im Batch des Writers liegt.
- **Login:** Ohne Login kann jeder jeden Namen eingeben. Es gibt keine Kontrolle, ob der Name
  wirklich der Person gehört.
- **Auftrag:** Der schriftliche Auftrag fehlt weiterhin. Ob es weitere Fälle oder Extras gibt,
  weiss ich ohne ihn nicht.
