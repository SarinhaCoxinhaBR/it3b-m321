# Relay: Umsetzungsplan der Chat-Oberfläche

**Relay, die Chat-App aus Modul M321 · Klasse IT3b · Bewertung 3**

**Ziel:** Die Chat-App läuft im Browser unter `http://localhost:8080`. Man wählt einen Raum, schreibt
eine Nachricht, und sie erscheint sofort in jedem Fenster, das denselben Raum offen hat. Das
Gateway ist der einzige Dienst mit einem Port nach aussen.

**Architektur:** `Browser → gateway → chat-service`. Das `gateway` (nginx) liefert die fertigen
Dateien der Oberfläche aus und leitet `POST /messages` und `GET /stream` unverändert an den
`chat-service` weiter. Die Oberfläche (`web-ui`) öffnet pro Raum einen Stream mit `EventSource`,
sammelt die Nachrichten ohne Doppelte und zeigt sie an.

Seit dem 18.12.2026 gehört der Verlauf dazu, siehe «Nachtrag» und «Umplanung» weiter unten.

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
| 10 | `feat: chat-service liest den Verlauf eines Raums aus der Datenbank` | Nachtrag S2. Zuerst der Server: Ohne Endpunkt hat die Oberfläche nichts zu holen |
| 11 | `feat: Oberfläche zeigt beim Öffnen eines Raums den Verlauf` | Benutzt den Endpunkt aus Schritt 10 |
| 12 | `test: Szenario-Skript prüft den Verlauf über das Gateway` | Misst S2 am laufenden Stack von aussen |
| 13 | `docs: Verlauf in Spezifikation, Plan und README nachführen` | Zum Schluss, wenn feststeht, was gebaut ist |
| 14 | `docs: Umplanung nach dem Abgleich mit dem Auftrag` | Der Auftrag lag erst am 18.12.2026 vor. Dieser Eintrag wird gepusht, bevor Schritt 15 beginnt |
| 15 | `fix: Oberfläche holt nach einer Neuverbindung den Verlauf nach` | S5 und S7 scheitern daran. Zuerst der Code, dann beschreibt die Spezifikation das fertige Verhalten |
| 16 | `docs: Spezifikation an den Auftrag angleichen` | Schreibt die Lernende. Kommt nach Schritt 15, damit S5 so drinsteht, wie es gebaut ist |
| 17 | `docs: Stand der Prüfung vor der Abgabe` | Zum Schluss: die acht Szenarien noch einmal auf einem frischen Klon |
| 18 | `feat: Oberfläche in Violett, mit hellem und dunklem Modus` | Mein Wunsch vom 18.12.2026, siehe zweite Umplanung. Kommt nach Schritt 15 und vor Schritt 16 und 17, damit Skizze und Schlussprüfung den endgültigen Stand zeigen |
| 19 | `feat: Räume ins Archiv legen und zurückholen (Extra)` | Extra, eigene Idee. Zuletzt, nach den acht Szenarien, und nur nach Absprache mit der Lehrperson. Wird es nicht gebaut, steht das hier im Plan |
| 20 | `docs: Skizze der Chat-Oberfläche` | Dritte Umplanung: ein Bild statt einer Handzeichnung. Auf meinen Wunsch sofort, vor Schritt 15 und 18 |
| 21 | `docs: Kommentare über den Ereignis-Funktionen der Live-Verbindung` | Vierte Umplanung, Fund der Schlussprüfung zu S8. Nach Schritt 15 und 18, die den Code noch ändern, und vor Schritt 17 |
| 22 | `docs: README sagt, dass zum Starten Docker reicht` | Vierte Umplanung, Fund der Schlussprüfung. Vor Schritt 17, weil die Schlussprüfung den frischen Klon nach dem README startet |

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

## Umplanung vom 18.12.2026: Abgleich mit dem Auftrag

**Änderungsgrund:** Den schriftlichen Auftrag «Bewertung 3: Chat-Oberfläche» (Ausgabe 11.12.2026)
hatte die KI bis zum Vormittag des 18.12.2026 nicht. An diesem Tag habe ich ihn in die Sitzung
eingefügt. Die KI hat darauf den Stand von GitHub (`70552de`) in einem frischen Klon gestartet, nur
mit Docker, und die acht Szenarien des Auftrags in Chrome mit drei Fenstern durchgespielt.

### Ergebnis der Messung am Stand `70552de`

19 von 21 Prüfungen bestanden. S1, S2, S3, S4 und S6 bestehen ganz. Zwei Prüfungen scheitern:

| Szenario | Was scheitert | Ursache |
|---|---|---|
| S5 | Die zwei Nachrichten, die das andere Fenster sendet, sobald es wieder senden kann, fehlen danach in allen drei Fenstern | Nach `docker compose restart chat-service` nimmt der chat-service schon wieder Nachrichten an, bevor die Fenster ihren Stream neu geöffnet haben. Der Puffer für `Last-Event-ID` liegt im Speicher und ist nach dem Neustart leer. Die Nachrichten stehen in der Datenbank, aber die Oberfläche holt den Verlauf nur beim Öffnen eines Raums |
| S7 | Die Fehlermeldung kommt, und der Text bleibt. Nach dem Start wird die Nachricht angenommen, erscheint aber in keinem Fenster | Dieselbe Ursache |

S8 hat die KI am Quelltext geprüft: über jeder der 43 Funktionen, Klassen und Methoden in
`web-ui/src` und über jedem der 53 Tests steht ein Kommentar, das `README.md` sagt, wie man startet,
und `.env` und `node_modules` sind nicht im Repo.

### Was gemessen am Auftrag sonst fehlt

- **Spezifikation:** die Skizze des Bildschirms, der Satz zu den Extras («ausdrücklich keine»), die
  Fälle S4, S5, S6 und S7 so, wie der Auftrag sie beschreibt, der Fall S8, die Begründung für die
  Änderung am Backend (Verlauf) und der Aufruf `GET /stream` im Vertrag. Der Auftrag sagt: «Du
  schreibst sie selbst. Die KI darf gegenlesen, nicht verfassen.» Die Sätze, die am 18.12.2026 von
  der KI stammen (Liste in Schritt 13), ersetze ich in Schritt 16 durch eigene.
- **Tests:** Es fehlt ein Test, der ausdrücklich zeigt, dass eine Nachricht nach einer
  Neuverbindung nicht doppelt erscheint. Bisher gab es nur den Test, dass dieselbe Nachricht am
  selben Stream nicht doppelt erscheint.

### Wo der Ablauf vom Auftrag abweicht

Der Auftrag verlangt: «Der Plan liegt committet und gepusht auf GitHub, bevor der erste Schritt
beginnt. Umplanen nur als eigener Eintrag mit Änderungsgrund, der alte Text bleibt stehen.» Das
war nicht überall so, und es lässt sich nicht nachträglich richtigstellen:

- Am 16.12.2026 war der Plan der erste Commit, vor den Schritten 1 bis 8. Gepusht wurde er aber
  zusammen mit ihnen, nach dem Bau.
- Beim Nachtrag vom 18.12.2026 hat die KI die Schritte 10 bis 12 gebaut und committet, bevor der
  Eintrag dazu im Plan committet war. Er kam erst mit Schritt 13.
- Im Nachtrag hat die KI alten Text des Plans überschrieben: Ziel, Architektur, eine Zeile der
  Abgrenzung, eine Entscheidung, die Dateistruktur und die offenen Punkte. Mit dieser Umplanung
  steht der alte Text wieder da. Was sich daran geändert hat, steht in der Tabelle unten.

Ab hier gilt die Reihenfolge des Auftrags: Dieser Eintrag wird committet und gepusht, bevor
Schritt 15 beginnt.

### Was am alten Text nicht mehr gilt

| Stelle im Plan | Alter Text | Gilt seit dem 18.12.2026 |
|---|---|---|
| Ziel und Architektur | Raum wählen, schreiben, live sehen. Das Gateway leitet `POST /messages` und `GET /stream` weiter | Dazu kommt der Verlauf: `GET /messages?roomId=…`, der chat-service liest ihn aus PostgreSQL (Schritt 10 und 11) |
| Abgrenzung | «Verlauf beim Öffnen eines Raums» ist nicht Teil des Plans | Der Verlauf ist gebaut. Abgegrenzt bleibt: älterer Verlauf als die letzten 50 Nachrichten |
| Entscheidungen der KI | chat-service: «Kein Code geändert» | Seit Schritt 10 liest der chat-service den Verlauf. Für Senden und Stream bleibt die Schnittstelle aus Bewertung 2 |
| Dateistruktur | 39 Tests, keine Datei im `chat-service` | Neu: `ui-s2` im Skript, `loadHistory` in `chatApi.ts`, `addHistory` in `messages.ts`, im chat-service `MessageHistoryRepository.java`, `GET /messages` in `MessageController.java`, `503` für die Datenbank in `MessageExceptionHandler.java`, JDBC in `pom.xml` und `application.yml`. 53 Tests in `web-ui` |
| Offene Punkte | «S2 und S3 sind unbekannt» | Erledigt: Der Auftrag liegt vor, alle acht Szenarien sind bekannt |
| Offene Punkte | «Lücke nach einem Fehler … lässt sich nicht schliessen» | Wird in Schritt 15 geschlossen |

### Offene Punkte (Stand 18.12.2026)

- **Extras:** keine gebaut. Der Auftrag gibt dafür keine Punkte, verlangt aber den Satz dazu in der
  Spezifikation.
- **Verlauf nur 50 Nachrichten:** Weiter zurück blättern kann man nicht.
- **Gleiche Sendezeit:** Haben zwei Nachrichten exakt dieselbe `sent_at`, legt die Abfrage ihre
  Reihenfolge im Verlauf nicht fest.
- **Kein Login**, **hängender chat-service** und **nginx als root**: wie am 16.12.2026, siehe unten.

---

## Schritt 15: Verlauf nach einer Neuverbindung nachholen

**Ziel:** Nach jeder Neuverbindung stehen alle Nachrichten in der Seite, auch die, die gesendet
wurden, bevor der Stream wieder offen war. Keine steht doppelt da.

**Warum an dieser Stelle:** S5 und S7 scheitern daran. Die Spezifikation beschreibt danach das
fertige Verhalten.

**Auftrag an die KI:**
> Jedes Mal, wenn der Stream «verbunden» meldet, holt `ChatRoom` den Verlauf eine Sekunde später
> noch einmal. `addHistory` führt den Verlauf und die angezeigten Nachrichten zusammen: jede ID ein
> Mal, sortiert nach `sentAt`. Tests: Eine Nachricht aus der Lücke erscheint nach der
> Neuverbindung. Eine Nachricht, die nach der Neuverbindung noch einmal kommt, steht ein Mal da.
> Die Reihenfolge stimmt auch dann, wenn der Verlauf Nachrichten enthält, die zeitlich zwischen den
> angezeigten liegen.

**Test:**
```bash
cd web-ui && npm test
```
Danach die acht Szenarien des Auftrags in Chrome, auf einem frisch gebauten Stack.

**Fragen vor dem Commit:**
1. `web-ui/src/ChatRoom.tsx`: Warum wartet die Seite nach «verbunden» eine Sekunde, bevor sie den
   Verlauf nachlädt?
2. `web-ui/src/messages.ts`, `addHistory`: Warum werden die Nachrichten nach `sentAt` sortiert, statt
   den Verlauf einfach vorne anzuhängen?
3. S5: Warum hilft `Last-Event-ID` nach `docker compose restart chat-service` nicht?

**Geprüft und korrigiert:** Von der KI geprüft: Am Stand dieses Commits `npm test` 60 von 60 grün,
`npm run build` läuft durch. In Chrome mit drei Fenstern die Szenarien S1 bis S7 des Auftrags, auf
einer frischen Kopie und nur mit Docker: 21 von 21 Prüfungen, zwei Mal gemessen (zusammen mit dem
Code von Schritt 18). Gegenprobe am Stand des Tags `bewertung-3`, also ohne diesen Schritt: 19 von
21, zwei Mal, es scheitern S5 und S7 wie am Morgen. Ein zweiter, unabhängiger KI-Lauf fand am Code
keinen Fehler, aber einen ungenauen Kommentar in `addHistory` und einen Test, der auch ohne die
Kopie vor `sort()` grün blieb. Beides hat die KI vor dem Commit nachgebessert. Ohne die Kopie wird
der Test jetzt rot. Nachfragen der KI vom 18.12.2026, meine Antworten in Stichworten: Die Seite
wartet eine Sekunde, weil der batch-writer Nachrichten erst nach 200 ms in die Datenbank schreibt
und auch die zuletzt gesendete gespeichert sein muss, bevor der Verlauf geladen wird. Sortiert wird
nach `sentAt`, weil sich Nachrichten aus Stream und Datenbank zeitlich überlappen und in
unterschiedlicher Reihenfolge eintreffen. Von der KI ergänzt: Die Nachrichten aus der Lücke gehören
zwischen die schon angezeigten, vorne angehängt stünden sie zuoberst. `Last-Event-ID` hilft nicht,
weil der neu gestartete chat-service die Events des alten Prozesses nicht kennt und die Nachrichten
aus der Zeit des Neustarts nie über den Stream gingen, sie stehen nur in der Datenbank. Von der KI
ergänzt: Der Puffer für `Last-Event-ID` liegt im Speicher des chat-service und ist nach dem
Neustart leer.

---

## Schritt 16: Spezifikation an den Auftrag angleichen

**Ziel:** Die Spezifikation enthält alles, was der Auftrag in Abschnitt 04 verlangt, in meinen
Worten.

**Warum an dieser Stelle:** Nach Schritt 15, damit S5 so beschrieben ist, wie es gebaut ist.

**Auftrag an die KI:**
> Stelle mir Fragen zu dem, was in der Spezifikation fehlt: Extras, die Fälle S4 bis S8 nach dem
> Auftrag, die Begründung für den Verlauf im Backend, der Aufruf `GET /stream`. Trage meine
> Antworten ein. Schreibe keinen Satz selbst. Die Skizze des Bildschirms zeichne ich.

**Test:** Jeder Punkt aus Abschnitt 04 des Auftrags («Spezifikation») steht in
`docs/spec-chat-oberflaeche.md`.

**Geprüft und korrigiert:** Die KI hat mir am 18.12.2026 zuerst 14 Fragen gestellt, danach nochmals
neun, und zu einigen die Fakten aus dem Code dazugeschrieben (Statuscodes, Namen der Felder, Wortlaut
der Meldungen). Meine erste Fassung der Antworten passte an zehn Stellen nicht zu meinem Code, zum
Beispiel bei den Namen der Felder, beim Umschalter und bei S5. Die KI hat die Abweichungen
aufgelistet und diese Fassung nicht eingetragen. Danach habe ich neu geantwortet. Die KI hat jede
Antwort gegen den Code geprüft und eingetragen. Für S5 und den Umschalter hat sie meine Antworten
auf die Fragen zu Schritt 15 und 18 verwendet. Von der KI korrigiert: Nach dem Neuladen ist das
Design nicht wieder hell, eine gespeicherte Wahl gilt weiter. Von der KI stammen in der
Spezifikation: die Daten in der Zeile zum Auftrag, der Satz «Sonst hat die Oberfläche keine» bei den
Extras, die Überschriften, der Schlusssatz bei «Änderung am Backend», die Spalte «Erwartet» der
Handgriffe (aus meinen Antworten zusammengesetzt) und weiterhin die Zeilen S2 und S3 der
Abnahmekriterien. Die Sätze der KI vom 18.12.2026 in 1.5, bei den Bausteinen und zum Neuladen sind
durch meine ersetzt. Von der KI geprüft: Jeder Punkt aus Abschnitt 04 des Auftrags steht jetzt in
der Spezifikation: Technologie, Vertrag mit `GET /stream`, Skizze, die Fälle S1 bis S8, Extras,
Abnahmekriterien mit Handgriff, Begründung der Änderung am Backend.

---

## Schritt 17: Stand der Prüfung vor der Abgabe

**Ziel:** Der Stand, auf den der Tag `bewertung-3` kommt, besteht die acht Szenarien.

**Warum an dieser Stelle:** Zum Schluss. Was nach dem Tag kommt, zählt nicht mehr.

**Auftrag an die KI:**
> Klone den Stand von GitHub frisch, starte ihn nur mit Docker und spiele S1 bis S7 in Chrome
> durch. Prüfe S8 am Quelltext. Trage das Ergebnis im Plan ein.

**Test:** Frischer Klon, `cp .env.example .env`, `docker compose up -d --build`, dann die acht
Szenarien.

**Geprüft und korrigiert:** Von der KI geprüft am 18.12.2026 um 18:30: frischer Klon von GitHub auf
dem Commit `de3738c`, im Klon gab es weder `.env` noch `node_modules`. Gestartet nur mit
`cp .env.example .env` und `docker compose up -d --build`, so wie es im neuen Abschnitt des
`README.md` steht. Nur das `gateway` veröffentlicht einen Port (`127.0.0.1:8080`). In Chrome mit drei
Fenstern S1 bis S7: 21 von 21 Prüfungen, zwei Mal. Heller und dunkler Modus: 8 von 8. S8 am
Quelltext: `.env`, `node_modules` und `dist` sind nicht im Repo, in `docker-compose.yml` steht ein
einziger `ports:`-Eintrag, über jeder Funktion, jedem Bauteil und jedem Test in `web-ui/src` steht
ein Kommentar. Die Tabelle steht unten bei «Stand der Prüfung (18.12.2026, Schlussprüfung)». Zu
diesem Schritt gibt es keinen neuen Code, darum keine Fragen der KI.

---

## Umplanung vom 18.12.2026 (2): Violett, heller und dunkler Modus, Archiv

**Änderungsgrund:** Die KI hat mir am 18.12.2026 ein Bild der Oberfläche gezeigt. Der Aufbau gefällt
mir, aber statt Grün möchte ich Violett, dazu einen hellen und einen dunklen Modus und ein Archiv
für Räume. Die KI hat mir vier Beispielbilder gemacht (Variante A kräftig und B sanft, je hell und
dunkel). Das Aussehen ist laut Auftrag frei wählbar. Das Archiv ist ein Extra der Art «Eigene Idee».

**Meine Aufträge an die KI dazu (Wortlaut):**
> i liked it but instead of green use violet

> make it mor violet and a dark mode and light mode version, mache so das es auch ein
> arquivierungs system hat und normalle chat mache paar beispiele

> okay use them and push them on github

**Entscheidungen der KI (noch zu prüfen):**

| Thema | Entscheidung | Warum |
|---|---|---|
| Variante | A, kräftig: violette Seitenleiste, eigene Nachrichten voll violett | Ich habe «more violet» verlangt und keine der zwei Varianten genannt |
| Heller und dunkler Modus | Ein Knopf oben schaltet um. Die Wahl liegt im `localStorage` | Sie soll beim nächsten Besuch noch gelten, auch in einem neuen Tab |
| Archiv | Die Oberfläche merkt sich im `localStorage`, welche Räume im Archiv liegen. Nachrichten, chat-service und Datenbank ändern sich nicht | So ändert das Extra den Nachrichtenvertrag nicht und kann kein Szenario stören |

**Reihenfolge:** Schritt 18 kommt nach Schritt 15 und vor den Schritten 16 und 17. So zeigen die
Skizze in der Spezifikation und die Schlussprüfung den endgültigen Stand. Schritt 19 kommt zuletzt.
Der Auftrag sagt: «Erst die acht Szenarien zum Laufen bringen, dann Extras», und zu einer eigenen
Idee: «Vorher kurz mit mir absprechen.» Schritt 19 beginnt deshalb erst, wenn die Szenarien
bestehen und ich mit der Lehrperson gesprochen habe.

**Was am alten Text nicht mehr gilt:** Im Nachtrag steht, eigene Nachrichten seien «rechts und
grün». Nach Schritt 18 sind sie rechts und violett.

---

## Schritt 18: Violett, heller und dunkler Modus

**Ziel:** Die Oberfläche ist violett statt grün (Variante A). Ein Knopf oben schaltet zwischen
hellem und dunklem Modus um, und die Wahl bleibt nach dem Neuladen.

**Warum an dieser Stelle:** Nach Schritt 15, weil der Code dort noch in Arbeit ist. Vor Schritt 16
und 17, damit Skizze und Schlussprüfung nicht noch einmal gemacht werden müssen.

**Auftrag an die KI:** Wortlaut oben. Daraus abgeleitet:
> Stelle `web-ui/src/style.css` auf Violett um, Variante A. Alle Farben stehen als Variablen an
> einem Ort, einmal für hell und einmal für dunkel. Ein Knopf im Kopf der Seite schaltet um, die
> Wahl liegt im `localStorage`. Tests: Am Anfang hell, der Knopf schaltet um, die Wahl bleibt.

**Test:**
```bash
cd web-ui && npm test
```
Danach im Chrome, in beiden Modi: S3 (eigene und fremde Nachrichten auf einen Blick zu
unterscheiden) und S6 (2000 Zeichen brechen um).

**Fragen vor dem Commit:**
1. `web-ui/src/style.css`: Warum stehen die Farben ein Mal als Variablen da und nicht an jeder
   Stelle, die sie benutzt?
2. `web-ui/src/theme.ts`: Warum liegt die Wahl im `localStorage` und der Name im `sessionStorage`?
3. Woran erkennt jemand die eigene Nachricht, der Farben schlecht unterscheiden kann?

**Geprüft und korrigiert:** Von der KI geprüft: `npm test` 68 von 68 grün, zwei Mal, `npm run build`
läuft durch. In Chrome in beiden Modi, zwei Mal: 8 von 8 Prüfungen. S3: eigene Nachricht rechts,
fremde links, andere Farbe. Kontrast der Schrift: hell 7.1 (eigene) und 18.1 (fremde), dunkel 5.7
und 13.5, verlangt sind mindestens 4.5. S6: 2000 Zeichen brechen in beiden Modi um. Die Wahl bleibt
nach dem Neuladen. Die Szenarien S1 bis S7 mit diesem Code: 21 von 21, zwei Mal. Der unabhängige
KI-Lauf fand in `App.theme.test.tsx` einen unnötigen Umweg über `container`, die KI hat ihn vor dem
Commit entfernt. Nachfragen der KI vom 18.12.2026, meine Antworten in Stichworten: Die Farben stehen
als Variablen da, damit man das Thema zentral an einer Stelle wechseln kann und alle Elemente die
neue Farbe übernehmen, ohne jede Stelle einzeln anzupassen. `localStorage` ist tab-übergreifend, so
ist das Thema in allen Fenstern gleich. `sessionStorage` gilt pro Tab, damit zwei Fenster
nebeneinander unterschiedliche Namen tragen können. Von der KI ergänzt: Ein schon offenes zweites
Fenster wechselt erst beim nächsten Laden, und `localStorage` bleibt auch nach dem Schliessen des
Browsers. Wer Farben schlecht unterscheidet, erkennt die eigene Nachricht an der Position rechts
(`align-self: flex-end`).

---

## Schritt 19: Archiv für Räume (Extra)

**Ziel:** Ein Raum lässt sich ins Archiv legen und zurückholen. Links stehen zwei Listen: «Chats»
und «Archiv».

**Warum an dieser Stelle:** Zuletzt. Ein Extra gibt keine Punkte und darf kein Szenario stören.

**Voraussetzung:** Die acht Szenarien bestehen, das Extra ist mit der Lehrperson abgesprochen, und
es steht in der Spezifikation, bevor die KI es baut.

**Auftrag an die KI:** Wortlaut oben. Daraus abgeleitet:
> Ein Knopf «Archivieren» im Kopf des Raums legt den offenen Raum ins Archiv, ein Knopf beim Raum
> im Archiv holt ihn zurück. Die Liste der archivierten Räume liegt im `localStorage`. Ein Raum im
> Archiv lässt sich weiterhin öffnen. Am Server ändert sich nichts.

**Test:**
```bash
cd web-ui && npm test
```
Danach die acht Szenarien noch einmal.

**Fragen vor dem Commit:**
1. Sieht das andere Fenster, dass ich einen Raum archiviert habe? Warum?
2. Landet etwas davon in der Datenbank?

**Geprüft und korrigiert:** Nicht gebaut. Mein Entscheid vom 18.12.2026: «Das Archiv baue ich nicht,
das bleibt hinter dem Pflichtumfang zurück.» Es gibt dazu keinen Commit. In der Spezifikation steht
es unter «Extras».

---

## Umplanung vom 18.12.2026 (3): Die Skizze ist ein Bild, keine Handzeichnung

**Änderungsgrund:** In Schritt 16 steht: «Die Skizze des Bildschirms zeichne ich.» Das gilt nicht
mehr. Die Lehrperson hat mir am 18.12.2026 gesagt, die Skizze müsse nicht selbst gezeichnet sein.

**Was stattdessen gilt:** Die Skizze ist das Bild `docs/skizze-chat-oberflaeche.png`. Es ist mit
ChatGPT erzeugt (Herkunft laut Datei: chatgpt.com) und zeigt dieselben vier Fenster wie die
Beispielbilder, die die KI (Claude) vorher gemacht hat: Variante A und B, je hell und dunkel, mit
einem Archiv in der Seitenleiste.

**Unterschied zur Oberfläche:** Gebaut wird Variante A (Schritt 18). Das Archiv ist das Extra aus
Schritt 19 und noch nicht gebaut. Das Logo in der Seitenleiste und die runden Formen des Bildes
sind nicht geplant.

**Reihenfolge:** Das Bild wird auf meinen Wunsch sofort committet und gepusht, vor den Schritten 15
und 18. Die warten noch auf meine Antworten zu den Fragen der KI.

---

## Umplanung vom 18.12.2026 (4): Funde der Schlussprüfung

**Änderungsgrund:** Am Nachmittag des 18.12.2026 hat die KI auf meinen Auftrag den Stand zwei Mal
gegen den Auftrag geprüft: einmal selbst und einmal durch einen zweiten, unabhängigen KI-Lauf, der
nur den Auftrag und das Repo bekam. Am Code der Schritte 15 und 18 fand der zweite Lauf keinen
Fehler. Er fand zwei Stellen, die zu keinem geplanten Schritt gehören:

| Fund | Wo | Warum es zählt |
|---|---|---|
| Zwei Ereignis-Funktionen ohne eigenen Kommentar | `web-ui/src/liveConnection.ts`, `newSource.onopen` und `newSource.onerror` | S8 verlangt einen Kommentar über jeder Funktion. Die Funktion `connect` darum herum ist kommentiert, die zwei darin nicht |
| Das `README.md` nennt Java 21 und Maven als Voraussetzung | Abschnitt «Für Lernende: so startest du» | Die Lehrperson startet nur mit Docker. Dass das reicht, steht nirgends |

Die Lücken der Spezifikation, die er ausserdem fand, gehören zu Schritt 16.

**Meine Aufträge an die KI dazu (Wortlaut):**
> und kontrolliere zwei mal ob hand in 1,2,3,4 alle anforderungen erfüllt sind und sei genau dabei

> mache

Zum zweiten Auftrag habe ich die Liste der Funde eingefügt, die mir die KI vorher gezeigt hatte.

**Reihenfolge:** Schritt 21 und 22 kommen nach Schritt 15 und 18 und vor Schritt 16 und 17. Dieser
Eintrag wird committet und gepusht, bevor Schritt 21 beginnt. Die Commits der Umplanungen 2 und 4
sind reine Planeinträge und haben in der Tabelle oben keine eigene Nummer.

---

## Schritt 21: Kommentare über den Ereignis-Funktionen (S8)

**Ziel:** Über jeder Funktion in `web-ui/src` steht ein Kommentar, auch über `newSource.onopen` und
`newSource.onerror` in `liveConnection.ts`.

**Warum an dieser Stelle:** Nach Schritt 15 und 18, die den Code noch ändern. Vor Schritt 17, damit
die Schlussprüfung S8 am endgültigen Stand misst.

**Auftrag an die KI:** Wortlaut oben. Daraus abgeleitet:
> Setze in `web-ui/src/liveConnection.ts` je einen Kommentar über `newSource.onopen` und
> `newSource.onerror`. Er sagt, wann der Browser die Funktion aufruft und warum es sie gibt. Am
> Verhalten ändert sich nichts.

**Test:**
```bash
cd web-ui && npm test
```
Dazu die Suche der KI nach Funktionen ohne Kommentar: null Treffer, auch bei den Ereignis-Funktionen.

**Fragen vor dem Commit:**
1. `web-ui/src/liveConnection.ts`, `newSource.onopen`: Wann ruft der Browser diese Funktion auf, und
   was steht danach neben dem Namen des Raums?
2. `newSource.onerror`: In welchem Fall öffnet unser Code selbst einen neuen Stream, und in welchem
   überlässt er das dem Browser?

**Geprüft und korrigiert:** Von der KI geprüft: `npm test` 68 von 68 grün, `npm run build` läuft
durch. Die Suche nach Ereignis-Funktionen ohne Kommentar direkt darüber: null Treffer. Geändert sind
vier Kommentarzeilen in `liveConnection.ts`, sonst nichts. Nachfragen der KI vom 18.12.2026, meine
Antworten in Stichworten: Der Browser ruft `onopen` auf, sobald der Server den Stream angenommen hat,
danach steht «verbunden» neben dem Raumnamen. Unser Code öffnet selbst einen neuen Stream, wenn der
Browser aufgegeben hat (`CLOSED`). Im anderen Fall überlässt er das Wiederherstellen dem Browser. Von
der KI korrigiert: Dieser Zustand heisst `CONNECTING`, ich schrieb «connection».

---

## Schritt 22: README, Starten nur mit Docker

**Ziel:** Das `README.md` sagt in einem kurzen Abschnitt, wie man die Chat-App startet: `.env` aus
`.env.example`, ein Befehl, die Adresse. Dort steht auch, dass dafür Docker allein reicht und dass
Java, Maven und Node nur für die Tests nötig sind.

**Warum an dieser Stelle:** Vor Schritt 17. Die Schlussprüfung startet den frischen Klon genau so,
wie es im `README.md` steht.

**Auftrag an die KI:** Wortlaut oben. Daraus abgeleitet:
> Ergänze im `README.md` einen Abschnitt «Chat-App starten»: `cp .env.example .env`,
> `docker compose up -d --build`, dann `http://localhost:8080`. Schreib dazu, dass ausser Docker
> nichts installiert sein muss, und wofür Java 21, Maven und Node gebraucht werden. Die Zeile der
> Lehrperson mit den Voraussetzungen bleibt stehen.

**Test:** Frischer Klon, nur die Befehle aus dem neuen Abschnitt, danach `http://localhost:8080`
im Browser.

**Fragen vor dem Commit:**
1. Die Oberfläche wird mit Node und Vite gebaut. Warum muss auf dem Rechner der Lehrperson trotzdem
   kein Node installiert sein?
2. Wofür braucht man Java 21 und Maven, wenn die App auch ohne sie startet?

**Geprüft und korrigiert:** Von der KI geprüft: Der neue Abschnitt hat 15 Zeilen, keine vorhandene
Zeile des `README.md` ist geändert. Alle drei Dienste mit eigenem Code bauen in ihrem Dockerfile:
`gateway` mit `node:24-alpine`, `chat-service` und `batch-writer` mit `maven:3.9-eclipse-temurin-21`.
Auf einer frischen Kopie, nur mit `.env.example` und `docker compose up -d --build`, bestanden die
Szenarien S1 bis S7 am 18.12.2026 zwei Mal (vor diesem Schritt gemessen). Der Start im frischen Klon
von GitHub nach genau diesem Abschnitt gehört zu Schritt 17. Nachfragen der KI vom 18.12.2026, meine
Antworten in Stichworten: Node läuft nur im Build-Container von Docker, und das fertige Ergebnis wird
ins nginx-Image kopiert, auf dem Host braucht es Node nicht. Java 21 und Maven braucht man nur zum
Ausführen der Java-Tests (`mvn clean test`). Von der KI ergänzt: Auch `scripts/scenarios.sh all` und
`live` brauchen beides, weil sie `mvn clean test` als S1 starten.

---

## Stand der Prüfung (18.12.2026, Schlussprüfung durch die KI)

Gemessen am Nachmittag und Abend des 18.12.2026. Die Tabellen darunter sind älter und bleiben stehen.

| Prüfung | Stand | Ergebnis |
|---|---|---|
| Frischer Klon von GitHub, nur Docker, Chrome mit drei Fenstern, S1 bis S7 | `de3738c` | 21 von 21 Prüfungen, zwei Mal |
| Heller und dunkler Modus in Chrome (S3, S6, Kontrast, Wahl bleibt) | `de3738c` | 8 von 8 |
| `npm test` in `web-ui` | `38cc7e8`, danach nur noch `README.md` und Plan geändert | 68 von 68 grün |
| `npm run build` | `38cc7e8` | läuft durch, auch die Typprüfung |
| `scripts/scenarios.sh ui` | Kopie des Arbeitsordners mit Schritt 15 und 18 | 6 von 6 `BESTANDEN`, zwei Mal |
| `scripts/scenarios.sh live` (Bewertung 2, mit S6) | dieselbe Kopie | 8 von 8 `BESTANDEN`, zwei Mal |
| `scripts/scenarios.sh all` (Bewertung 1) | dieselbe Kopie | 8 von 8 `BESTANDEN`, zwei Mal |
| S8: Kommentar über jeder Funktion, jedem Bauteil, jedem Test | `38cc7e8` | 129 gefunden, 0 ohne, dazu 0 Ereignis-Funktionen ohne |
| Gegenprobe am alten Stand des Tags `bewertung-3` (`3466b0d`), Chrome S1 bis S7 | `3466b0d` | 19 von 21, zwei Mal: S5 und S7 scheitern |

In `web-ui` sind es jetzt 68 Tests. Die Zahl 53 weiter oben im Plan gilt für den Stand vom Morgen.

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

## Offene Punkte (Stand 16.12.2026)

Der Stand vom 18.12.2026 steht in der «Umplanung» weiter oben.

- **S2 und S3 sind unbekannt.** Sobald der Auftrag vorliegt: vergleichen und nachbauen.
- **Lücke nach einem Fehler:** Gibt der Browser auf (502 oder 410), beginnt der neue Stream ohne
  ID. Nachrichten aus der Zeit dazwischen fehlen. Ohne Endpunkt für den Verlauf lässt sich das
  nicht schliessen.
- **Kein Login:** Jede Person wählt ihren Namen frei, auch einen, den schon jemand benutzt.
- **Hängender chat-service:** Nimmt er die Verbindung an, antwortet aber nicht, wartet das
  Gateway bis zu 60 s (`proxy_read_timeout`).
- **nginx läuft im Container als root.** Der chat-service hat seit dem 15.12.2026 einen eigenen
  Benutzer, das Gateway noch nicht.
