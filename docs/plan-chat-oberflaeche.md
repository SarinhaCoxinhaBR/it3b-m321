# Relay: Umsetzungsplan der Chat-Oberfläche

**Relay, die Chat-App aus Modul M321 · Klasse IT3b · Bewertung 3**

**Ziel:** Die Chat-App läuft im Browser unter `http://localhost:8080`. Man wählt einen Raum, sieht
dessen Verlauf, schreibt eine Nachricht, und sie erscheint sofort in jedem Fenster, das denselben
Raum offen hat. Das Gateway ist der einzige Dienst mit einem Port nach aussen.

**Architektur:** `Browser → gateway → chat-service`. Das `gateway` (nginx) liefert die fertigen
Dateien der Oberfläche aus und leitet `POST /messages`, `GET /messages` und `GET /stream`
unverändert an den `chat-service` weiter. Die Oberfläche (`web-ui`) öffnet pro Raum einen Stream mit
`EventSource`, holt den Verlauf des Raums, sammelt die Nachrichten ohne Doppelte und zeigt sie an.
Den Verlauf liest der `chat-service` aus PostgreSQL (seit dem Nachtrag vom 18.12.2026).

**Tech-Stack:** nginx 1.28, React 19, TypeScript 7, Vite 8, Vitest 5, Testing Library, Node 24
(nur zum Bauen und Testen), Docker Compose.

**Spezifikation:** [`spec-chat-oberflaeche.md`](spec-chat-oberflaeche.md).

## So ist dieser Plan entstanden

Die KI (Claude) hat alle Schritte am 16.12.2026 in einer Sitzung gebaut. Einen Auftrag der
Lehrperson gab es nicht. Grundlage waren die Fälle S1, S4, S5, S6 und S7 aus dem grill-me-Skill der
Lehrperson, die drei Entscheidungen aus der Rückfrage und der Gesamtauftrag unten. Alle weiteren
Entscheidungen hat die KI selbst getroffen. Sie stehen in der zweiten Tabelle.

Die Aufträge pro Schritt hat die KI aus dem Gesamtauftrag abgeleitet. Jeder entspricht genau einem
Commit. Committet wird ein Schritt erst, wenn die Fragen dazu beantwortet sind. Die Antworten
kommen als Stichworte ins Feld «Geprüft und korrigiert».

Die Spezifikation besteht aus meinen Antworten auf die Fragen der KI. Die KI hat das Gerüst
angelegt, einzeln gefragt, meine Sätze eingetragen und Tippfehler korrigiert. War eine Antwort
falsch, hat sie das gesagt, und ich habe neu formuliert. Den fertigen Text habe ich freigegeben.
Der Code war am 16.12.2026 vor der Spezifikation fertig. Sie ist deshalb danach entstanden und
nicht, wie bei Bewertung 1 und 2, vor dem ersten Schritt.

**Nachtrag vom 18.12.2026:** An diesem Tag habe ich der KI die Beschreibung von S2 und S3 gegeben.
S2: Wer einen Raum öffnet, sieht dessen Verlauf, die älteste Nachricht zuoberst, jede mit Absender
und Uhrzeit. S3: Zwei Fenster mit zwei Namen im selben Raum, eine Nachricht erscheint im anderen
Fenster innert 2 s, nur ein Mal, und die eigene ist von der fremden zu unterscheiden. Den
schriftlichen Auftrag hatte die KI weiterhin nicht. S3 war schon gebaut, S2 fehlte. Die KI hat S2
in den Schritten 10 bis 13 nachgebaut, sie stehen unten im Abschnitt «Nachtrag».

### Gesamtauftrag an die KI (Wortlaut)

> ok lass mit der 3. abgabe starten, bist du bereit?

> mach es einfach fertig

### Entscheidungen aus der Rückfrage

| Frage der KI | Entscheidung |
|---|---|
| Liegt der Auftrag der Lehrperson vor? | Nein. Grundlage sind S1, S4, S5, S6 und S7 aus dem grill-me-Skill. S2 und S3 sind unbekannt |
| Wie wird das Gateway gebaut? | nginx, wie im `README.md`. `PLANUNG.md` nennt Spring Boot mit WebSocket, gebaut ist aber Server-Sent Events |
| Womit wird die Oberfläche gebaut? | React, TypeScript und Vite, wie in `PLANUNG.md`. Die KI hatte HTML und JavaScript ohne Build empfohlen |

### Entscheidungen der KI (noch zu prüfen)

| Thema | Entscheidung | Warum |
|---|---|---|
| Pfade am Gateway | `/` für die Oberfläche, `/messages` und `/stream` wie beim chat-service | nginx reicht Pfad und Inhalt unverändert durch, es braucht keine Regel zum Umschreiben |
| Port | `127.0.0.1:8080` | Nur der eigene Computer erreicht die App, nicht das ganze WLAN |
| chat-service finden | `resolver 127.0.0.11` und eine Variable in `proxy_pass` | nginx schlägt den Namen sonst nur beim Start nach und fände den chat-service nach einem Neustart mit neuer Adresse nicht mehr |
| Fehler schnell melden | `proxy_connect_timeout 3s` | Sonst hängt eine Anfrage bis zu 60 s, wenn der chat-service nicht erreichbar ist |
| Räume | Drei feste Räume mit festen UUIDs in `rooms.ts` | Der chat-service kennt Räume nur als UUID und legt keine an |
| Absender | Name aus einem Eingabefeld, `senderId` als zufällige UUID pro Tab im `sessionStorage` | Es gibt noch kein Login. Pro Tab, damit zwei Fenster zwei Personen sind |
| Eigene Nachricht | Erscheint erst, wenn sie über den Stream zurückkommt | Ein Weg für alle Nachrichten, keine Doppelten durch lokales Einfügen |
| Neuverbindung | Der Browser verbindet selbst neu und schickt `Last-Event-ID`. Gibt er auf (Antwort 502 oder 410), öffnet die Oberfläche nach 2 s einen neuen Stream ohne ID | `EventSource` kann bei einem selbst geöffneten Stream keinen Header setzen. Nach 410 wäre die ID ohnehin wertlos |
| Doppelte | `addMessage` vergleicht die IDs | Die ID vergibt der Server, sie ist für jede Nachricht eindeutig |
| Raumwechsel | `ChatRoom` bekommt den Raum als `key`. Das Aufräumen des Effekts schliesst den Stream | React wirft das alte Bauteil samt Liste weg. Es kann keine Nachricht des alten Raums mehr ankommen |
| Fehler beim Senden | Eine Meldung für alle Fälle, der Text bleibt im Feld | Für die Person zählt nur: gesendet oder nicht |
| chat-service | Am 16.12.2026 kein Code geändert. Seit dem 18.12.2026 liest er den Verlauf (Nachtrag) | Für Senden und Stream reicht die Schnittstelle aus Bewertung 2. Der Verlauf braucht einen neuen Endpunkt |
| Kommentare | Deutsch, Code auf Englisch | So verlangt es `CLAUDE.md`. Bei Bewertung 2 waren die Kommentare im neuen Code englisch |

## Globale Vorgaben

- **Code auf Englisch, Kommentare und Dokumente auf Deutsch**, wie in `CLAUDE.md`.
- **Regeln aus CLAUDE.md, soweit sie auf TypeScript passen:** ein Ergebnis pro Zeile, `for` statt
  verketteter Listen-Funktionen, Kommentar über jeder Funktion und jedem Bauteil, sprechende Namen.
- **Genau ein `ports:`-Eintrag** in `docker-compose.yml`, beim `gateway`.
- **Fremder Text nie als HTML:** kein `dangerouslySetInnerHTML`, kein `innerHTML`.
- **Jeder Commit hat genau ein Thema**, eine deutsche Message und die Zeile
  `Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>`.
- **Voraussetzung:** Docker läuft. Für die Tests der Oberfläche Node 24 mit npm.

## Abgrenzung

| Bewusst nicht in diesem Plan | Warum |
|---|---|
| Keycloak-Login | Im `README.md` als «folgt». Ohne Auftrag ist offen, ob es zu Bewertung 3 gehört |
| Älterer Verlauf als die letzten 50 Nachrichten | Der Verlauf kam am 18.12.2026 dazu (Nachtrag). Er zeigt die letzten 50 Nachrichten, weiter zurück blättern kann man nicht |
| Räume anlegen, Mitglieder, Zugriffsrechte | Wie bei Bewertung 2: Wer die Raum-ID kennt, hört mit |
| JavaFX-Client | In `PLANUNG.md` als Kür |
| Entwicklungsserver von Vite (`npm run dev`) | Gestartet wird über `docker compose`. Ein zweiter Weg bräuchte eine eigene Proxy-Einstellung |

## Dateistruktur

```
.dockerignore                         # **/dist kommt nicht in den Build-Kontext
docker-compose.yml                    # Dienst gateway, der einzige ports:-Eintrag
README.md                             # Stand, Befehle, Dokumente
scripts/scenarios.sh                  # S2 angepasst, neu: ui, ui-tests, ui-s1, ui-s2, ui-stream, ui-s5, ui-s7
gateway/
├── Dockerfile                        # Stufe 1 baut web-ui mit Node, Stufe 2 liefert mit nginx aus
└── nginx.conf                        # Oberfläche, /messages, /stream ohne Puffer
web-ui/
├── package.json, package-lock.json   # Pakete und die Befehle build und test
├── tsconfig.json                     # Einstellungen für die Typprüfung
├── vite.config.ts                    # Build und Testumgebung
├── index.html                        # das Element root und der Einstieg
└── src/
    ├── main.tsx                      # setzt App in die Seite
    ├── App.tsx                       # Name, Raumwahl, gibt ChatRoom den Raum als key
    ├── ChatRoom.tsx                  # holt den Verlauf (S2), hält den Stream offen, sammelt die Nachrichten
    ├── RoomList.tsx                  # die Knöpfe der Räume
    ├── MessageList.tsx               # zeigt die Nachrichten als Text (S6)
    ├── MessageInput.tsx              # Eingabefeld und Senden (S7)
    ├── liveConnection.ts             # EventSource öffnen, schliessen, neu verbinden (S4, S5)
    ├── chatApi.ts                    # POST /messages (S1), GET /messages für den Verlauf (S2)
    ├── messages.ts                   # Typ ChatMessage, addMessage ohne Doppelte, addHistory, canSend
    ├── rooms.ts                      # die drei Räume mit ihren UUIDs
    ├── sender.ts                     # senderId und Name im sessionStorage
    ├── style.css                     # Aussehen
    ├── testing/FakeEventSource.ts    # Attrappe für die Tests
    └── *.test.ts, *.test.tsx         # 39 Tests am 16.12.2026, 53 seit dem Nachtrag
chat-service/                         # nur im Nachtrag vom 18.12.2026 (Schritt 10)
├── pom.xml                           # JDBC und der Treiber für PostgreSQL
└── src/main/
    ├── resources/application.yml     # Adresse der Datenbank, Timeout 3 s
    └── java/…/chatservice/
        ├── repository/MessageHistoryRepository.java  # das SELECT für den Verlauf
        ├── controller/MessageController.java         # GET /messages
        └── controller/MessageExceptionHandler.java   # Datenbank weg ergibt 503
```

## Reihenfolge und Commits

| Nr | Commit-Message | Warum an dieser Stelle |
|---|---|---|
| 0 | `docs: Umsetzungsplan der Chat-Oberfläche` | Dieser Plan, vor dem ersten Schritt |
| 1 | `chore: Projekt web-ui mit React, TypeScript und Vite anlegen` | Ohne Projekt gibt es nichts zu bauen und nichts zu testen |
| 2 | `feat: gateway liefert die Oberfläche aus und leitet an den chat-service weiter` | Der Weg vom Browser zum chat-service muss stehen, bevor die Oberfläche ihn benutzt. Er lässt sich mit curl allein prüfen |
| 3 | `feat: Nachrichten ohne Doppelte sammeln` | Reine Logik ohne Browser und Netz, zuerst testbar |
| 4 | `feat: Nachricht über POST /messages senden` | Braucht nur `fetch`, noch keine Bauteile |
| 5 | `feat: Live-Verbindung zu einem Raum mit Neuverbindung` | Der schwierigste Teil, allein testbar mit einer Attrappe für `EventSource` |
| 6 | `feat: Räume wählen, Nachrichten anzeigen und senden` | Setzt 3 bis 5 zusammen. Erst jetzt gibt es etwas zu sehen |
| 7 | `test: Szenario-Skript um das Gateway erweitern` | Misst am laufenden Stack von aussen, so wie der Browser |
| 8 | `docs: README-Stand für die Chat-Oberfläche nachführen` | Zum Schluss, wenn feststeht, was vorhanden ist |
| 9 | `docs: Spezifikation der Chat-Oberfläche` | Schreibt die Lernende selbst. Sie kommt nach dem Bau, siehe «So ist dieser Plan entstanden» |
| 10 | `feat: chat-service liest den Verlauf eines Raums aus der Datenbank` | Nachtrag S2. Zuerst der Server: Ohne Endpunkt hat die Oberfläche nichts zu holen |
| 11 | `feat: Oberfläche zeigt beim Öffnen eines Raums den Verlauf` | Benutzt den Endpunkt aus Schritt 10 |
| 12 | `test: Szenario-Skript prüft den Verlauf über das Gateway` | Misst S2 am laufenden Stack von aussen |
| 13 | `docs: Verlauf in Spezifikation, Plan und README nachführen` | Zum Schluss, wenn feststeht, was gebaut ist |

---

## Schritt 1: Projekt `web-ui`

**Ziel:** Ein leeres React-Projekt mit TypeScript, das sich bauen und testen lässt. Die App zeigt
nur den Titel.

**Warum an dieser Stelle:** Jeder weitere Schritt braucht `npm test` und `npm run build`.

**Auftrag an die KI:**
> Lege `web-ui/` an: `package.json` mit React 19, TypeScript, Vite, Vitest, jsdom und Testing
> Library, die Befehle `build` (`tsc --noEmit && vite build`) und `test` (`vitest run`),
> `tsconfig.json`, `vite.config.ts` mit der Testumgebung jsdom, `index.html`, `src/main.tsx` und
> eine Komponente `App`, die nur den Titel zeigt. Ein Test prüft den Titel.

**Test:**
```bash
cd web-ui && npm ci && npm test && npm run build
```

**Fragen vor dem Commit:**
1. `web-ui/src/main.tsx`, `if (rootElement === null)`: Was passiert, wenn in `index.html` das
   Element mit der ID `root` fehlt?
2. `web-ui/package.json`, `"build": "tsc --noEmit && vite build"`: Was prüft `tsc --noEmit`, und
   was passiert mit dem Build, wenn es einen Fehler findet?

**Geprüft und korrigiert:** Von der KI geprüft: `npm test` und `npm run build` grün. Nachfragen der KI vom 16.12.2026, meine
Antworten in Stichworten: Fehlt das Element `root`, liefert `getElementById` nichts. Ich schrieb
zuerst `0`, von der KI korrigiert: `null`. `main.tsx` wirft dann einen Fehler, React startet nie
und die Seite bleibt leer. `tsc --noEmit` prüft die Typen, `vite build` selbst prüft keine. Von der
KI ergänzt: Wegen `&&` läuft `vite build` nach einem Typfehler gar nicht.

---

## Schritt 2: Gateway

**Ziel:** Unter `http://localhost:8080` kommt die Oberfläche, `POST /messages` und `GET /stream`
gehen an den chat-service. Kein anderer Dienst veröffentlicht einen Port.

**Warum an dieser Stelle:** Der Weg vom Browser zum chat-service lässt sich mit curl prüfen, bevor
es eine Oberfläche gibt. Fehler im Proxy fallen so früh auf.

**Auftrag an die KI:**
> Baue `gateway/` mit nginx. Das Dockerfile baut in einer ersten Stufe `web-ui` und kopiert das
> Ergebnis in das nginx-Image. `nginx.conf`: `/` liefert die Dateien aus, `/messages` und `/stream`
> gehen unverändert an `chat-service:8080`, der Stream ohne Puffer. Trag den Dienst in
> `docker-compose.yml` ein, als einzigen mit `ports:`.

**Test:**
```bash
docker compose up -d --build
curl -s http://localhost:8080/ | grep 'id="root"'
curl -sN "http://localhost:8080/stream?roomId=3f2b1c4e-0000-0000-0000-000000000001"
```
Erwartet: die Seite kommt, und am Stream steht sofort `:connected`.

**Fragen vor dem Commit:**
1. `gateway/nginx.conf`, `proxy_buffering off;`: Was kommt beim Browser an, wenn diese Zeile fehlt?
2. `docker-compose.yml`, `"127.0.0.1:8080:8080"`: Was bedeuten die drei Teile, und was ändert sich
   ohne `127.0.0.1:`?
3. `gateway/nginx.conf`, `resolver 127.0.0.11 valid=5s;` und `set $chat_service …`: Wann geht das
   Senden kaputt, wenn dort stattdessen nur `proxy_pass http://chat-service:8080;` steht?

**Geprüft und korrigiert:** Von der KI geprüft: `docker compose up -d --build` und die curl-Befehle. Gegenprobe ohne
`proxy_buffering off`: Nach 4 s kommt am Stream nichts an. Nachfragen der KI vom 16.12.2026, meine
Antworten in Stichworten: Ohne `proxy_buffering off` bleiben die Nachrichten im Gateway hängen
(erst nach einem Hinweis auf den Kommentar beantwortet). `127.0.0.1` ist die Adresse des eigenen
Computers, das erste `8080` der Port dort. Das zweite `8080` hielt ich für einen Fehler, von der
KI korrigiert: Es ist der Port im Container, auf dem nginx lauscht. Ohne `resolver` und Variable
merkt sich nginx die Adresse des chat-service nur beim Start. Von der KI ergänzt: Kaputt geht es,
sobald der chat-service eine neue Adresse bekommt, zum Beispiel als neuer Container.

---

## Schritt 3: Nachrichten sammeln

**Ziel:** `addMessage` hängt eine Nachricht an eine Liste an und lässt eine schon bekannte ID
weg. `canSend` sagt, ob ein Text gesendet werden darf.

**Warum an dieser Stelle:** Reine Logik. Sie lässt sich ohne Browser, Netz und React testen und
entscheidet «keine Doppelten» (S5).

**Auftrag an die KI:**
> Schreibe `web-ui/src/messages.ts`: den Typ `ChatMessage` mit den Feldern des Streams,
> `addMessage(messages, newMessage)` ohne Doppelte und ohne die alte Liste zu verändern, und
> `canSend(text)`. Dazu Tests.

**Test:**
```bash
cd web-ui && npx vitest run src/messages.test.ts
```

**Fragen vor dem Commit:**
1. `web-ui/src/messages.ts`, `return messages;` in `addMessage`: Warum gibt die Funktion bei einer
   bekannten ID die alte Liste zurück und keine Kopie?
2. `canSend("   ")`: Was kommt zurück, und warum prüft der Server den Text trotzdem auch?

**Geprüft und korrigiert:** Von der KI geprüft: `npx vitest run src/messages.test.ts` grün. Nachfragen der KI vom 16.12.2026,
meine Antworten in Stichworten: Bei einer bekannten ID sieht man auf dem Bildschirm keinen
Unterschied. Von der KI ergänzt: `addMessage` gibt dann die alte Liste zurück, und weil es keine
neue Liste ist, zeichnet React nichts neu. Der Server prüft den Text trotzdem, weil der Prüfung
im Client nie zu trauen ist. Von der KI ergänzt: `canSend("   ")` ergibt `false`, und jemand kann
den `POST` auch ohne die Oberfläche schicken, zum Beispiel mit curl.

---

## Schritt 4: Nachricht senden

**Ziel:** `sendMessage` schickt eine Nachricht als JSON an `/messages` und sagt, ob der Server sie
angenommen hat.

**Warum an dieser Stelle:** Braucht nur `fetch`. Die Bauteile aus Schritt 6 rufen die Funktion
später nur noch auf.

**Auftrag an die KI:**
> Schreibe `web-ui/src/chatApi.ts`: `sendMessage(message)` macht ein `POST` an die relative
> Adresse `/messages` und gibt `true` bei 202 zurück, sonst `false`, auch wenn keine Antwort
> kommt. Tests mit einer Attrappe für `fetch`: 202, 400, 503, kein Netz.

**Test:**
```bash
cd web-ui && npx vitest run src/chatApi.test.ts
```

**Fragen vor dem Commit:**
1. `web-ui/src/chatApi.ts`, `fetch("/messages", …)`: An welche Adresse geht die Anfrage, wenn die
   Seite von `http://localhost:8080` geladen wurde, und warum braucht es kein CORS?
2. Wann läuft der `catch`-Zweig, und warum läuft er bei einer Antwort `503` nicht?

**Geprüft und korrigiert:** Von der KI geprüft: `npx vitest run src/chatApi.test.ts` grün. Nachfragen der KI vom 16.12.2026,
meine Antworten in Stichworten: CORS braucht es, wenn Protokoll, Host oder Port der Anfrage von
denen der Seite abweichen. Von der KI ergänzt: Der `fetch` geht an `http://localhost:8080/messages`,
also an denselben Ursprung. Bei `503` gibt `sendMessage` `false` zurück. Von der KI ergänzt: Der
`catch`-Zweig läuft dabei nicht, denn `503` ist eine Antwort. `fetch` wirft nur, wenn gar keine
Antwort kommt.

---

## Schritt 5: Live-Verbindung

**Ziel:** `openLiveConnection` öffnet den Stream eines Raums, gibt jede Nachricht weiter, meldet
den Zustand der Verbindung und gibt eine Funktion zum Schliessen zurück. Gibt der Browser auf,
öffnet sie nach 2 s selbst einen neuen Stream.

**Warum an dieser Stelle:** Der schwierigste Teil. Mit einer Attrappe für `EventSource` lässt er
sich prüfen, bevor ein Bauteil ihn benutzt.

**Auftrag an die KI:**
> Schreibe `web-ui/src/liveConnection.ts` mit `openLiveConnection(roomId, onMessage, onStatus)`.
> Der Browser verbindet bei einem Abbruch selbst neu (`readyState` ist `CONNECTING`). Hat er
> aufgegeben (`CLOSED`), öffnet die Funktion nach 2 s einen neuen Stream. Die zurückgegebene
> Funktion schliesst den Stream und bricht eine geplante Neuverbindung ab. Tests mit
> `FakeEventSource` und angehaltener Uhr.

**Test:**
```bash
cd web-ui && npx vitest run src/liveConnection.test.ts
```

**Fragen vor dem Commit:**
1. `web-ui/src/liveConnection.ts`, `const browserGaveUp = newSource.readyState === EventSource.CLOSED;`:
   In welchem Fall ist das `true`, und was passiert, wenn es `false` ist?
2. Woher kommt die ID der letzten Nachricht, wenn der Browser selbst neu verbindet, und warum hat
   ein Stream, den `connect` nach 2 s öffnet, keine?
3. `clearTimeout(reconnectTimer);` in `close`: Was würde nach einem Raumwechsel passieren, wenn
   diese Zeile fehlt?

**Geprüft und korrigiert:** Von der KI geprüft: `npx vitest run src/liveConnection.test.ts` grün. Nachfragen der KI vom
16.12.2026, meine Antworten in Stichworten: Ist `browserGaveUp` `false`, ist der Browser noch in
`CONNECTING` und verbindet selbst neu. Von der KI ergänzt: Bei `true` hat er aufgegeben, und
`connect` öffnet nach 2 s selbst einen neuen Stream. Ein neues `EventSource` ist frisch und hat
keine Vorgeschichte. Von der KI ergänzt: Die ID merkt sich das alte `EventSource` im Browser und
schickt sie nur bei seinem eigenen Neuverbinden mit. Zu `clearTimeout` in `close` lag ich falsch
(ich meinte, es gehöre ins `onopen`). Von der KI korrigiert: Ohne die Zeile läuft die geplante
Neuverbindung nach dem Raumwechsel trotzdem und öffnet einen Stream des alten Raums, den niemand
mehr schliesst.

---

## Schritt 6: Die Bauteile

**Ziel:** Die fertige Oberfläche: Name eingeben, Raum wählen, Nachrichten sehen und senden.

**Warum an dieser Stelle:** Setzt die Schritte 3 bis 5 zusammen. Die Fälle S4, S6 und S7 werden
hier entschieden.

**Auftrag an die KI:**
> Schreibe die Bauteile `App`, `ChatRoom`, `RoomList`, `MessageList` und `MessageInput`, dazu
> `rooms.ts`, `sender.ts` und `style.css`. Beim Raumwechsel schliesst sich der alte Stream, und
> die alte Liste verschwindet (S4). Fremder Text erscheint als Text (S6). Schlägt das Senden
> fehl, bleibt der Text im Feld, und eine Meldung erscheint (S7). Tests für jeden dieser Fälle.

**Test:**
```bash
cd web-ui && npm test
docker compose up -d --build gateway
```
Danach `http://localhost:8080` in zwei Fenstern öffnen und einander schreiben.

**Fragen vor dem Commit:**
1. `web-ui/src/App.tsx`, `<ChatRoom key={room.id} …>`: Was macht React beim Raumwechsel wegen
   `key`, und welche Zeile in `ChatRoom.tsx` schliesst dabei den alten Stream?
2. `web-ui/src/MessageList.tsx`, `{message.content}`: Was sehen die anderen, wenn jemand
   `<b>fett</b>` schickt, und warum?
3. `web-ui/src/MessageInput.tsx`: Welche Zeile sorgt dafür, dass der Text nach einem Fehler im
   Feld bleibt, und was würde ohne `event.preventDefault()` passieren?

**Geprüft und korrigiert:** Von der KI geprüft: `npm test` grün (39 Tests), dazu zwei Fenster in Chrome, automatisch bedient. Nachfragen der KI
vom 16.12.2026, meine Antworten in Stichworten: Beim Raumwechsel löscht React das alte Bauteil und
ruft dabei die Aufräum-Funktion des `useEffect` auf (von der KI ergänzt: die Zeile
`return closeConnection;`, dahinter steht `source.close()`). Schickt jemand `<b>fett</b>`, sehen
die anderen genau diese Zeichen, weil React alles in geschweiften Klammern als reinen Text
behandelt. Nach einem Fehler bleibt der Text im Feld, weil `setText("")` im `else`-Zweig bewusst
fehlt. Ohne `event.preventDefault()` schickt der Browser das Formular auf die klassische Art ab
(von der KI ergänzt: Dabei lädt die Seite neu, Liste und Stream sind weg).

---

## Schritt 7: Szenario-Skript

**Ziel:** `scripts/scenarios.sh ui` prüft das Gateway am laufenden Stack von aussen. Die
bestehenden Läufe `all` und `live` bleiben grün, obwohl es jetzt einen veröffentlichten Port gibt.

**Warum an dieser Stelle:** Braucht den fertigen Stack. Was im Browser passiert (S4, S6), misst
kein curl, das prüfen die Tests aus Schritt 6.

**Auftrag an die KI:**
> Erweitere `scripts/scenarios.sh`: `ui-tests` (npm test), `ui-s1` (Oberfläche und `POST` unter
> derselben Adresse, kein anderer Dienst mit Port), `ui-stream` (Nachricht nach höchstens 2 s am
> Stream), `ui-s5` (Nachholen mit `Last-Event-ID` über das Gateway), `ui-s7` (ohne chat-service
> schnelle Fehlerantwort, danach wieder 202) und `ui` für alle. Passe S2 an: fünf Dienste, nur
> das Gateway mit Port, genau ein `ports:`-Eintrag.

**Test:**
```bash
scripts/scenarios.sh ui
scripts/scenarios.sh all
scripts/scenarios.sh live
```

**Fragen vor dem Commit:**
1. `scripts/scenarios.sh`, `ui_s5`, `room=$(new_uuid)`: Warum benutzt diese Prüfung einen eigenen
   Raum?
2. `s2`, `port_entries=$(grep -cE … docker-compose.yml)`: Warum zählt das Skript die
   `ports:`-Einträge und verlangt genau 1?

**Geprüft und korrigiert:** Von der KI geprüft: `scripts/scenarios.sh ui` 5 von 5, `all` 8 von 8 und `live`
8 von 8 `BESTANDEN`. Nachfragen der KI vom 16.12.2026, meine Antworten in Stichworten: `ui-s5`
besteht auch, wenn jemand gleichzeitig in «Allgemein» schreibt, weil die Prüfung einen eigenen
Raum mit einer neuen zufälligen UUID benutzt. Mit einem zweiten `ports:`-Eintrag zählt S2 zwei
und besteht nicht: In `docker-compose.yml` darf nur einer stehen, der des Gateways (von der KI
ergänzt: Die Regel steht in `CLAUDE.md`, nur die Web-App ist über localhost erreichbar).

---

## Schritt 8: README

**Ziel:** Das `README.md` sagt, was vorhanden ist, wie man die App öffnet und wie man sie prüft.

**Warum an dieser Stelle:** Zum Schluss, wenn feststeht, was gebaut ist.

**Auftrag an die KI:**
> Führe im `README.md` nach: Befehle für die Tests der Oberfläche und für `scripts/scenarios.sh ui`,
> die Adresse der App, die Tabelle «Was gebaut wird» mit `gateway` und `web-ui` als vorhanden,
> und die zwei neuen Dokumente.

**Test:** Die Befehle aus dem README in einem frischen Klon ausführen.

**Fragen vor dem Commit:**
1. Unter welcher Adresse öffnest du die App, und warum erreichst du den `chat-service` von deinem
   Computer aus nicht direkt?
2. Welcher Befehl prüft S4 und S6, und warum kann `curl` diese zwei Fälle nicht prüfen?

**Geprüft und korrigiert:** Von der KI geprüft: Alle Befehle aus dem README laufen im Klon. Ein frischer
Klon von GitHub lässt sich erst nach dem Push prüfen. Nachfragen der KI vom 16.12.2026, meine
Antworten in Stichworten: RabbitMQ hat in `docker-compose.yml` keinen `ports:`-Eintrag und ist
deshalb von aussen nicht erreichbar. Als Adresse der App nannte ich `http://localhost:15672`, von
der KI korrigiert: `http://localhost:8080`, der Port des Gateways. `curl` kann S4 und S6 nicht
prüfen, weil es keine Interaktionen im Browser nachstellen kann. Als Befehl nannte ich `bash`, von
der KI korrigiert: `npm test` in `web-ui`.

---

## Nachtrag vom 18.12.2026: Verlauf (S2)

**Anlass:** S2 und S3 wurden am 18.12.2026 bekannt, siehe «So ist dieser Plan entstanden». S3 war
gebaut: Eine Nachricht kommt über den Stream in jedes Fenster des Raums, `addMessage` lässt sie nur
ein Mal durch, und `MessageList` setzt eigene Nachrichten nach rechts und grün (`.message.own`),
fremde nach links und weiss. S2 fehlte: Der chat-service hatte keinen Endpunkt für den Verlauf.

**Gesamtauftrag an die KI (Wortlaut):** Ich habe der KI die Beschreibung von S2 und S3 ohne eigene
Worte eingefügt. Die KI hat daraus abgeleitet: S3 prüfen, S2 nachbauen.

### Entscheidungen der KI zum Verlauf (noch zu prüfen)

| Thema | Entscheidung | Warum |
|---|---|---|
| Wer liest den Verlauf | Der `chat-service` mit einem `SELECT` auf die Tabelle `message` | So steht es in `PLANUNG.md` («SELECT Historie»). Schreiben bleibt allein beim `batch-writer` |
| Endpunkt | `GET /messages?roomId=…` | Derselbe Pfad wie beim Senden. Das Gateway leitet ihn schon weiter, es braucht keine neue Regel |
| Wie viele | Die letzten 50, die älteste zuerst | Genau dafür gibt es seit Bewertung 1 den Index `idx_message_room_sent_at` (`docs/spec-batch-writer.md` 4.2) |
| Datenbank weg | `GET /messages` antwortet mit `503`. Senden und Stream laufen weiter | Der Pool verbindet sich erst bei der ersten Abfrage, und `docker-compose.yml` hat beim chat-service kein `depends_on` für `postgres`. S5 der Live-Zustellung verlangt, dass live ohne Datenbank geht |
| Reihenfolge in der Oberfläche | Der Stream öffnet sofort und wartet nicht auf den Verlauf | Würde er erst nach dem Laden geöffnet, ginge eine Nachricht verloren, die in dieser Zeit eintrifft |
| Doppelte | `addHistory` setzt den Verlauf vor die Nachrichten aus dem Stream und benutzt dafür `addMessage` | Eine Nachricht kann im Verlauf stehen und live ankommen. Die ID entscheidet |
| Verlauf nicht ladbar | Eine Meldung über der Liste, neue Nachrichten erscheinen trotzdem | Der Chat bleibt benutzbar, wenn nur die Datenbank fehlt |

---

## Schritt 10: Verlauf im chat-service

**Ziel:** `GET /messages?roomId=…` gibt die letzten 50 Nachrichten eines Raums zurück, die älteste
zuerst.

**Warum an dieser Stelle:** Ohne Endpunkt hat die Oberfläche nichts zu holen. Er lässt sich mit
Tests und mit curl allein prüfen.

**Auftrag an die KI:**
> Ergänze den chat-service um `GET /messages?roomId=…`. Eine Klasse `MessageHistoryRepository` liest
> mit `JdbcTemplate` die letzten 50 Nachrichten des Raums aus der Tabelle `message`, die älteste
> zuerst. Der chat-service schreibt nicht in die Datenbank und legt die Tabelle nicht an. Er muss
> auch ohne Datenbank starten und weiter senden und live zustellen. Fehlt die Datenbank, antwortet
> der Verlauf mit `503`. Tests mit einem echten PostgreSQL: Reihenfolge, nur der eigene Raum,
> Grenze 50, leerer Raum, ungültige `roomId`, ohne Datenbank.

**Test:**
```bash
mvn -pl chat-service -am test -Dtest='MessageHistory*,MessageExceptionHandlerTest,CodeRulesTest' -Dsurefire.failIfNoSpecifiedTests=false
```

**Fragen vor dem Commit:**
1. `MessageHistoryRepository.java`, `ORDER BY sent_at DESC LIMIT ?` und danach
   `Collections.reverse(messages)`: Warum holt die Abfrage die neusten zuerst, wenn die Oberfläche
   die älteste zuoberst zeigt?
2. `docker-compose.yml`, beim chat-service steht kein `depends_on` für `postgres`: Was antwortet
   `GET /messages`, wenn `postgres` gestoppt ist, und was passiert mit Senden und Stream?
3. Wer schreibt in die Tabelle `message`, und warum steht eine eben gesendete Nachricht nicht im
   selben Augenblick im Verlauf?

**Geprüft und korrigiert:** Von der KI geprüft: die 8 neuen Tests grün
(`MessageHistoryIntegrationTest` 5, `MessageHistoryWithoutDatabaseIntegrationTest` 2, einer in
`MessageExceptionHandlerTest`), danach `scripts/scenarios.sh live` 8 von 8 `BESTANDEN`, darin S5
ohne Datenbank. Nachfragen der KI vom 18.12.2026, meine Antworten in Stichworten: `DESC` wegen
`LIMIT 50`. Von der KI ergänzt: `LIMIT` behält die ersten 50 Zeilen der sortierten Liste. Mit `ASC`
wären das die 50 ältesten, die neusten fehlten. Ohne `postgres` antwortet `GET /messages` mit einem
Fehler, «internal server error» oder «connection refused». Von der KI korrigiert: Die Antwort ist
`503` und nicht `500`, weil `MessageExceptionHandler` die `DataAccessException` abfängt.
«Connection refused» passiert innen, zwischen chat-service und Datenbank. Senden und Stream laufen
weiter, sie brauchen nur RabbitMQ. Eine eben gesendete Nachricht liegt noch im Paket des
batch-writer und ist noch nicht in der Datenbank, darum findet `GET /messages` sie nicht.

---

## Schritt 11: Verlauf in der Oberfläche

**Ziel:** Beim Öffnen eines Raums steht dessen Verlauf in der Seite, die älteste Nachricht
zuoberst, und neue Nachrichten kommen darunter.

**Warum an dieser Stelle:** Benutzt den Endpunkt aus Schritt 10.

**Auftrag an die KI:**
> Ergänze `web-ui`: `loadHistory(roomId)` in `chatApi.ts` holt `GET /messages?roomId=…` und gibt die
> Liste zurück, oder `null`, wenn es nicht geht. `addHistory` in `messages.ts` setzt den Verlauf vor
> die Nachrichten aus dem Stream, ohne Doppelte. `ChatRoom` öffnet den Stream sofort und holt
> daneben den Verlauf. Geht das nicht, steht eine Meldung über der Liste. Tests mit einer Attrappe
> für `fetch`.

**Test:**
```bash
cd web-ui && npm test
```

**Fragen vor dem Commit:**
1. `web-ui/src/ChatRoom.tsx`: `openLiveConnection(…)` läuft, ohne auf `showHistory()` zu warten.
   Welche Nachricht ginge verloren, wenn die Oberfläche den Stream erst öffnete, nachdem der
   Verlauf geladen ist?
2. `web-ui/src/messages.ts`, `addHistory`: Eine Nachricht steht im Verlauf und kommt auch über den
   Stream. Welche Zeile sorgt dafür, dass sie nur ein Mal in der Seite steht?
3. `web-ui/src/MessageList.tsx`, `const isOwn = message.senderId === props.ownSenderId;`: Woran
   erkennt die Oberfläche die eigene Nachricht (S3), und was sieht man, wenn zwei Personen denselben
   Namen eingeben?

**Geprüft und korrigiert:** Von der KI geprüft: `npm test` 53 von 53 grün, `npm run build` läuft
durch. In Chrome mit vier Fenstern 16 von 16 Prüfungen zu S2 und S3, automatisch bedient. Nachfragen
der KI vom 18.12.2026, meine Antworten in Stichworten: Verloren gingen alle Nachrichten, die
zwischen dem Abschluss des Ladens und dem Öffnen des Streams gesendet werden. Der Verlauf ist dann
schon abgefragt, und der Stream ist noch nicht verbunden.
`if (message.id === newMessage.id) { return messages; }` verhindert das Duplikat. Geben zwei
Personen denselben Namen ein, bleibt die fremde Nachricht trotzdem links: Die Prüfung nutzt die ID,
nicht den Namen.

---

## Schritt 12: Szenario-Skript für den Verlauf

**Ziel:** `scripts/scenarios.sh ui-s2` misst S2 von aussen über das Gateway.

**Warum an dieser Stelle:** Braucht den laufenden Stack mit den Schritten 10 und 11.

**Auftrag an die KI:**
> Ergänze `scripts/scenarios.sh` um `ui-s2`: drei Nachrichten in einen eigenen Raum senden, warten,
> bis sie gespeichert sind, dann `GET /messages?roomId=…` über das Gateway. Bestanden, wenn genau die
> drei in der Reihenfolge des Sendens kommen, jede mit Absender und Zeit. `ui` ruft die Prüfung mit
> auf.

**Test:**
```bash
scripts/scenarios.sh ui
```

**Fragen vor dem Commit:**
1. `scripts/scenarios.sh`, `ui_s2`: Warum fragt das Skript den Verlauf in einer Schleife bis zu
   20 s lang ab, statt ein Mal direkt nach dem Senden?
2. Mit welchem Befehl prüfst du S2 allein, und welches Wort steht bei Erfolg da?

**Geprüft und korrigiert:** Von der KI geprüft: `scripts/scenarios.sh ui` 6 von 6 `BESTANDEN`,
darunter S2. Nachfragen der KI vom 18.12.2026, meine Antworten in Stichworten: Zur Schleife zuerst
«keine Ahnung». Nach dem Hinweis der KI auf meine Antwort zu Schritt 10: wegen des batch-writer, die
Schleife fragt so lange ab, bis das Paket geschrieben ist. Bei Erfolg steht `BESTANDEN`. Von der KI
ergänzt: Der Befehl für S2 allein ist `scripts/scenarios.sh ui-s2`.

---

## Schritt 13: Spezifikation, Plan und README

**Ziel:** Spezifikation, Plan und `README.md` beschreiben den Stand mit Verlauf.

**Warum an dieser Stelle:** Zum Schluss, wenn feststeht, was gebaut ist.

**Auftrag an die KI:**
> Führe `README.md` und diesen Plan nach. Stelle mir zu S2 und S3 Fragen für die Spezifikation und
> trage meine Antworten ein, wie am 16.12.2026.

**Test:** Die Befehle aus dem `README.md` laufen so, wie sie dastehen.

**Geprüft und korrigiert:** Von der KI geprüft: Die Befehle im `README.md` sind dieselben wie am
16.12.2026 und liefen am 18.12.2026 so durch (Tabelle unten). Für die Spezifikation hat die KI am
18.12.2026 zwei Fragen gestellt. Meine Antworten in Stichworten: S2: Beim Öffnen des Raums werden
gespeicherte Nachrichten aus der Datenbank geladen und angezeigt, jede mit Absendername und Inhalt.
Auf Nachfrage der KI ergänzt: Die älteste steht zuoberst, neben dem Absender steht der Zeitstempel,
höchstens 50 Nachrichten. S3: Die Nachricht wird per RabbitMQ über den SSE-Stream verteilt,
erscheint sofort in beiden Fenstern ohne Neuladen und bei Ben rechts als eigene.

In der Spezifikation stammen diese Stellen von der KI und nicht aus meinen Antworten: die Liste der
Antworten `200`, `400` und `503` in 1.5 (meine Antwort zu `503` war falsch, siehe Schritt 10), der
Satz zum Umdrehen der Liste, die neue Zeile zum chat-service bei den Bausteinen, der Satz zum
Neuladen, die zwei neuen Zeilen der Abnahmekriterien und die zwei geänderten offenen Punkte. Die
KI hat mir die zwei Fälle S2 und S3 und diese Liste gezeigt, bevor sie committet hat.

---

## Stand der Prüfung (18.12.2026, durch die KI, mit dem Verlauf)

| Prüfung | Ergebnis |
|---|---|
| `mvn clean test` (als S1 in `scripts/scenarios.sh`) | 72 von 72 grün, davon 8 neu für den Verlauf |
| `npm test` in `web-ui` | 53 von 53 grün |
| `npm run build` | läuft durch, auch die Typprüfung |
| `scripts/scenarios.sh ui` | 6 von 6 `BESTANDEN`, neu mit S2 |
| `scripts/scenarios.sh live` | 8 von 8 `BESTANDEN`, darin S5 ohne Datenbank |
| `scripts/scenarios.sh all` | 8 von 8 `BESTANDEN` |
| Vier Fenster in Chrome, automatisch bedient | 16 von 16 Prüfungen: S3 (im zweiten Fenster nach 29 ms, ein Mal, eigene rechts und fremde links, Absender und Uhrzeit), S2 (Verlauf in einem neuen Fenster und nach dem Neuladen, älteste zuoberst), ohne Datenbank (Meldung, live geht weiter, danach wieder Verlauf) |

Die Prüfung mit zwei Fenstern vom 16.12.2026 (20 Prüfungen) wurde am 18.12.2026 nicht wiederholt.

## Stand der Prüfung (16.12.2026, durch die KI)

| Prüfung | Ergebnis |
|---|---|
| `npm test` in `web-ui` | 39 von 39 grün |
| `npm run build` | läuft durch, auch die Typprüfung |
| `scripts/scenarios.sh ui` | 5 von 5 `BESTANDEN` |
| `scripts/scenarios.sh all` mit dem Gateway | 8 von 8 `BESTANDEN` |
| `scripts/scenarios.sh live` mit dem Gateway | 8 von 8 `BESTANDEN` |
| Gegenprobe ohne `proxy_buffering off` | Nach 4 s kommt nichts am Stream an, mit der Zeile sofort |
| Zwei Fenster in Chrome, automatisch bedient | 20 von 20 Prüfungen: Normalfall, S1, S4, S5 (Gateway und chat-service neu gestartet), S6, S7 |

## Offene Punkte

- **Der schriftliche Auftrag fehlt weiterhin.** S2 und S3 kamen am 18.12.2026 dazu, siehe
  Nachtrag. Ob es weitere Fälle oder Extras gibt, ist offen.
- **Lücke nach einem Fehler:** Gibt der Browser auf (502 oder 410), beginnt der neue Stream ohne
  ID. Nachrichten aus der Zeit dazwischen fehlen. Seit dem Nachtrag holt ein Neuladen der Seite sie
  aus dem Verlauf. Von selbst lädt die Oberfläche den Verlauf nach einer Neuverbindung nicht nach.
- **Kleine Lücke beim Öffnen eines Raums:** Eine Nachricht aus den rund 200 ms vor dem Öffnen kann
  fehlen. Sie ist noch nicht gespeichert, und der Stream war noch nicht offen. Nach dem Neuladen
  ist sie da.
- **Verlauf nur 50 Nachrichten:** Weiter zurück blättern kann man nicht.
- **Gleiche Sendezeit:** Haben zwei Nachrichten exakt dieselbe `sent_at`, legt die Abfrage ihre
  Reihenfolge im Verlauf nicht fest.
- **Kein Login:** Jede Person wählt ihren Namen frei, auch einen, den schon jemand benutzt.
- **Hängender chat-service:** Nimmt er die Verbindung an, antwortet aber nicht, wartet das
  Gateway bis zu 60 s (`proxy_read_timeout`).
- **nginx läuft im Container als root.** Der chat-service hat seit dem 15.12.2026 einen eigenen
  Benutzer, das Gateway noch nicht.
