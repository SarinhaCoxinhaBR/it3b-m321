# Relay: Umsetzungsplan der Chat-Oberfläche

**Relay, die Chat-App aus Modul M321 · Klasse IT3b · Bewertung 3**

**Ziel:** Die Chat-App läuft im Browser unter `http://localhost:8080`. Man wählt einen Raum, schreibt
eine Nachricht, und sie erscheint sofort in jedem Fenster, das denselben Raum offen hat. Das
Gateway ist der einzige Dienst mit einem Port nach aussen.

**Architektur:** `Browser → gateway → chat-service`. Das `gateway` (nginx) liefert die fertigen
Dateien der Oberfläche aus und leitet `POST /messages` und `GET /stream` unverändert an den
`chat-service` weiter. Die Oberfläche (`web-ui`) öffnet pro Raum einen Stream mit `EventSource`,
sammelt die Nachrichten ohne Doppelte und zeigt sie an.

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
| chat-service | Kein Code geändert | Die Schnittstelle aus Bewertung 2 reicht aus |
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
| Verlauf beim Öffnen eines Raums | Der chat-service hat keinen Endpunkt dafür. Man sieht Nachrichten ab dem Moment, in dem der Raum offen ist |
| Räume anlegen, Mitglieder, Zugriffsrechte | Wie bei Bewertung 2: Wer die Raum-ID kennt, hört mit |
| JavaFX-Client | In `PLANUNG.md` als Kür |
| Entwicklungsserver von Vite (`npm run dev`) | Gestartet wird über `docker compose`. Ein zweiter Weg bräuchte eine eigene Proxy-Einstellung |

## Dateistruktur

```
.dockerignore                         # **/dist kommt nicht in den Build-Kontext
docker-compose.yml                    # Dienst gateway, der einzige ports:-Eintrag
README.md                             # Stand, Befehle, Dokumente
scripts/scenarios.sh                  # S2 angepasst, neu: ui, ui-tests, ui-s1, ui-stream, ui-s5, ui-s7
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
    ├── ChatRoom.tsx                  # hält den Stream offen, sammelt die Nachrichten
    ├── RoomList.tsx                  # die Knöpfe der Räume
    ├── MessageList.tsx               # zeigt die Nachrichten als Text (S6)
    ├── MessageInput.tsx              # Eingabefeld und Senden (S7)
    ├── liveConnection.ts             # EventSource öffnen, schliessen, neu verbinden (S4, S5)
    ├── chatApi.ts                    # POST /messages (S1)
    ├── messages.ts                   # Typ ChatMessage, addMessage ohne Doppelte, canSend
    ├── rooms.ts                      # die drei Räume mit ihren UUIDs
    ├── sender.ts                     # senderId und Name im sessionStorage
    ├── style.css                     # Aussehen
    ├── testing/FakeEventSource.ts    # Attrappe für die Tests
    └── *.test.ts, *.test.tsx         # 39 Tests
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

- **S2 und S3 sind unbekannt.** Sobald der Auftrag vorliegt: vergleichen und nachbauen.
- **Lücke nach einem Fehler:** Gibt der Browser auf (502 oder 410), beginnt der neue Stream ohne
  ID. Nachrichten aus der Zeit dazwischen fehlen. Ohne Endpunkt für den Verlauf lässt sich das
  nicht schliessen.
- **Kein Login:** Jede Person wählt ihren Namen frei, auch einen, den schon jemand benutzt.
- **Hängender chat-service:** Nimmt er die Verbindung an, antwortet aber nicht, wartet das
  Gateway bis zu 60 s (`proxy_read_timeout`).
- **nginx läuft im Container als root.** Der chat-service hat seit dem 15.12.2026 einen eigenen
  Benutzer, das Gateway noch nicht.
