# Spezifikation: Chat-Oberfläche (Bewertung 3)

Relay, die Chat-App aus Modul M321 · Klasse IT3b

Ziel: Chat-Oberfläche über localhost: Raum wählen, Verlauf sehen, Nachricht senden, Nachrichten
live sehen, nach einem Verbindungsabbruch weiterlesen, Fehlschlag beim Senden.

Massstab: Eine Mitschülerin könnte die Oberfläche und das Gateway allein aus dieser Spezifikation
bauen.

## 0 Entscheidungen (16.12.2026)

| Frage | Entscheidung | Warum |
|---|---|---|
| Auftrag der Lehrperson | Den schriftlichen Auftrag (Ausgabe 11.12.2026) hatte ich als PDF schon vorher, hatte ihn aber nicht gesehen. Bis zum 18.12.2026 waren darum die Fälle S1, S4, S5, S6 und S7 aus dem grill-me-Skill der Lehrperson die Grundlage. Seit dem 18.12.2026 ist es der Auftrag mit den acht Szenarien S1 bis S8 | – |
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

Die Seite schickt die Nachricht als JSON. Die vier Felder von `POST /messages`:

- `roomId`: Wert aus dem gewählten Raum.
- `senderId`: Sein Wert kommt von einer zufällig generierten ID.
- `senderName`: vom Nutzer eingegeben.
- `content`: der Text, den der Nutzer eintippt.

Die Antworten des Servers:

- `202`: accepted, die Nachricht ist angekommen.
- `400`: eine ungültige Anfrage.
- `503`: Der Server oder ein abhängiger Dienst ist nicht erreichbar.
- `502`: Der chat-service ist gestoppt. Dann antwortet das Gateway, die Nachricht gilt als nicht
  gesendet, und mein Text bleibt im Feld.

Die Oberfläche behandelt nur den Statuscode `202` als erfolgreich gesendet. Bei allen anderen Codes
zeigt sie eine generische Fehlermeldung an und behält den eingegebenen Text im Eingabefeld. Der
Server prüft den Text trotzdem auch selbst, weil Client-Validierung nie vertrauenswürdig ist.

### 1.4 Was die Oberfläche empfängt

Die Seite ruft `GET /stream?roomId=…` auf. Bei einer Neuverbindung schickt der Browser automatisch
`Last-Event-ID` mit. Zurück kommen:

- `200` mit `text/event-stream`.
- `400` bei ungültiger `roomId`.
- `410` bei unbekannter ID.

Eine Nachricht hat `id`, `roomId`, `senderId`, `senderName`, `content` und `sentAt`. Stream und
Verlauf liefern genau dieselben sechs Felder, darum verarbeitet die Seite beide gleich.

Die Zeilen im Stream:

- `id:` ist die Nachrichten-ID. Der Browser merkt sie sich für den Reconnect-Header `Last-Event-ID`.
- `data:` ist die Nutzlast: das JSON mit der Nachricht, das im `onmessage`-Handler ankommt.
- Zeilen, die mit `:` beginnen, sind Kommentare, die der Browser ignoriert.

### 1.5 Der Verlauf (Nachtrag vom 18.12.2026)

Beim Öffnen eines Raums werden gespeicherte Nachrichten aus der Datenbank geladen und angezeigt. Die
Oberfläche holt sie mit `GET /messages?roomId=…`.

- Die älteste Nachricht steht zuoberst.
- Neben dem Absender steht noch der Zeitstempel.
- Der Verlauf lädt höchstens 50 Nachrichten.

Die Abfrage nimmt `ORDER BY sent_at DESC LIMIT 50`, weil ich die neuesten 50 will, und dreht die
Liste danach im Code um, damit sie im Chat von alt nach neu steht.

Die Antworten des Servers:

- `200` mit den Nachrichten als JSON.
- `400`, wenn `roomId` fehlt.
- `503`, wenn die Datenbank weg ist. Senden und Stream laufen weiter, sie brauchen nur RabbitMQ.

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
  ersetzt. Das dritte Fenster in Raum B sieht von A nichts, weil der Stream nach `roomId` gefiltert
  ist. Beim Wechsel nach A lädt die Seite den Verlauf von A und öffnet einen neuen Stream, damit ist
  alles da, was in A geschrieben wurde.
- **S5 – Neuverbindung:** Nach einem Abbruch ist der Browser noch im Connecting und versucht selber,
  die Verbindung zu erstellen. Bei `410` gibt der Browser auf und schliesst den Stream, worauf unser
  Code über `setTimeout` einen neuen Stream ohne ID öffnet. Ein neues `EventSource`-Objekt ist
  frisch: Es hat keine Historie. `addMessage` erkennt eine bereits angezeigte Nachricht an ihrer ID
  und ignoriert sie. Während des Neustarts steht neben dem Raumnamen «Verbindung unterbrochen,
  verbinde neu …». `Last-Event-ID` hilft nach einem Neustart nicht: Der neu gestartete chat-service
  kennt die Events des alten Prozesses nicht, und die Nachrichten aus der Zeit des Neustarts wurden
  nie über den Stream gesendet, sie stehen nur in der Datenbank. Darum lädt die Seite nach jeder
  Neuverbindung den Verlauf nach. Sie wartet damit eine Sekunde, weil der batch-writer Nachrichten
  erst nach 200 ms in die Datenbank schreibt und auch die zuletzt gesendete gespeichert sein muss,
  bevor der Verlauf geladen wird. Sortiert wird nach `sentAt`, weil sich Nachrichten aus Stream und
  Datenbank zeitlich überlappen und in unterschiedlicher Reihenfolge eintreffen. Nur das Sortieren
  nach `sentAt` garantiert eine korrekte chronologische Reihenfolge. Es erscheinen keine Doppelten.
- **Stream hinter dem Proxy:** Ohne `proxy_buffering off` bleiben die Nachrichten im Gateway hängen.
  Ohne Puffer geht jede Zeile direkt in den Browser. Ohne Variable und `resolver` merkt sich nginx
  die IP-Adresse des Containers nur beim Start.
- **S6 – Fremder Text:** Schickt jemand `<b>fett</b>`, sehen die anderen exakt diesen Text auf dem
  Bildschirm, weil React alles, was in geschweiften Klammern steht, direkt als reinen Text behandelt
  und nicht als HTML. Die 2000 Zeichen ohne Leerzeichen brechen in der Nachrichtenblase um, das
  Layout bleibt schmal, und nichts wird abgeschnitten. Leer kann ich nicht senden, weil Senden nur
  aktiv ist, wenn nach `trim()` noch Text übrig ist.
- **S7 – Senden schlägt fehl:** Der Text bleibt im Eingabefeld, weil `setText("")` im Fehlerfall
  (else-Zweig) bewusst nicht aufgerufen wird. Ohne `event.preventDefault()` würde der Browser das
  Formular auf die klassische Art absenden. Bei gestopptem chat-service antwortet das Gateway mit
  `502`, und über dem Feld steht «Nachricht nicht gesendet. Dein Text ist noch da, versuch es
  nochmals.» Nach dem Start schicke ich den Text nochmals mit Senden, dann kommt `202`, und die
  Nachricht erscheint ein Mal über den Stream.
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
- **S8 – Quelltext und README:** Ich halte mich an den Codestil: deutsche Kommentare über jeder
  Methode, eine Anweisung pro Zeile, `for` statt Stream, sprechende Namen. Von `.env` liegt nur
  `.env.example` im Repo, `node_modules` ist nicht eingecheckt.

## Extras

Der Umschalter hell/dunkel ist für mich ein kleines Extra. Sonst hat die Oberfläche keine.

- **So funktioniert er:** Ohne gespeicherte Wahl startet die Seite hell, eine gespeicherte Wahl gilt
  nach dem Neuladen wieder. Die Farben stehen als Variablen an einer Stelle, damit man das Thema
  zentral wechseln kann und alle Elemente die neue Farbe übernehmen, ohne jede Stelle einzeln
  anzupassen. Die Wahl liegt im `localStorage`: Das ist tab-übergreifend, so ist das Thema in allen
  Fenstern gleich. Der Name liegt im `sessionStorage`, das gilt pro Tab, damit zwei Fenster
  nebeneinander unterschiedliche Namen tragen können.
- **Am Vertrag ändert er nichts:** An den Nachrichten und am Server ändert das nichts, es geht kein
  Request raus.
- **Archiv:** Auf der Skizze ist ein Archiv zu sehen. Das Archiv baue ich nicht, das bleibt hinter
  dem Pflichtumfang zurück.

## 3 Bausteine

| Baustein | Ordner | Aufgabe |
|---|---|---|
| Gateway | `gateway/` | Enthält nginx, das die Requests an den `chat-service` weiterleitet und Port 8080 veröffentlicht |
| Oberfläche | `web-ui/` | Das React-Frontend mit der Chat-Oberfläche |
| chat-service | `chat-service/` | Senden und Stream sind wie in Bewertung 2. Nach dem Tag `bewertung-2` kamen die Korrekturen vom 15.12. dazu (`400` bei zu langem Absender, Kommentar `connected`, `connection-timeout` 3 s, Grenzen 750/250) und am 18.12. `GET /messages` für den Verlauf, siehe «Änderung am Backend» |

### Änderung am Backend

Der chat-service hatte nur POST und SSE, und ich brauche einen Lesepfad für den ersten Load, den
Raumwechsel und das Nachladen nach einem Neustart. Der Browser kann nicht direkt auf Postgres, und
der batch-writer bleibt der einzige Schreiber. Darum hat der chat-service `GET /messages` bekommen.

### Räume und Neuladen

Die UUIDs der Räume sind fest im Quellcode in `rooms.ts` hart codiert. Nach dem Neuladen sind Name
und `senderId` noch da (sie liegen im `sessionStorage`), der gewählte Raum und die Nachrichten sind
weg (React-State, beim Start leer). Der Verlauf ist noch da, weil er in Postgres liegt. Der Raum
fällt auf «Allgemein» zurück, und die Stream-Verbindung, der ungesendete Text und die Fehlermeldung
sind weg.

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

Von Hand im Browser:

| Fall | Handgriff | Erwartet |
|---|---|---|
| S5 | Drei Fenster über das Gateway auf Port 8080 öffnen, in A schreiben, den chat-service mit `docker compose restart chat-service` neu starten und im Browser zuschauen | Während des Neustarts steht neben dem Raumnamen «Verbindung unterbrochen, verbinde neu …», danach lädt die Seite den Verlauf nach, und es erscheinen keine Doppelten |
| S7 | `docker compose stop chat-service`, senden, Meldung lesen, `docker compose start chat-service`, nochmals senden | Die Meldung steht über dem Feld, der Text bleibt, nach dem Start kommt `202`, und die Nachricht erscheint ein Mal |
| S8 | `git ls-files` auf `node_modules` und `.env` prüfen, `.gitignore` und README lesen, Kommentare und Namen durchsehen | Kein Treffer bei `git ls-files`, Kommentar über jeder Funktion |

## Offene Punkte

- **Verlauf:** Man sieht nur die letzten 50 Nachrichten, weiter zurück blättern geht nicht. Eine
  eben gesendete Nachricht kann kurz fehlen, solange sie noch im Batch des Writers liegt.
- **Login:** Ohne Login kann jeder jeden Namen eingeben. Es gibt keine Kontrolle, ob der Name
  wirklich der Person gehört.
