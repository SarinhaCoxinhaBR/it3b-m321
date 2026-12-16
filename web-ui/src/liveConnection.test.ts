import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { openLiveConnection, RECONNECT_DELAY_MILLIS, type ConnectionStatus } from "./liveConnection";
import type { ChatMessage } from "./messages";
import { FakeEventSource } from "./testing/FakeEventSource";

// Der Raum, dessen Stream jeder Test öffnet.
const ROOM_ID = "3f2b1c4e-0000-0000-0000-000000000001";

// Vor jedem Test: EventSource durch die Attrappe ersetzen und die Uhr anhalten,
// damit der Test die 2 s Wartezeit nicht wirklich abwarten muss.
beforeEach(() => {
    FakeEventSource.reset();
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.useFakeTimers();
});

// Nach jedem Test wieder die echte Uhr und das echte EventSource einsetzen.
afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

/** Tut nichts. Für Tests, die eine Rückmeldung nicht interessiert. */
function ignore(): void {}

/** Der Stream geht an die relative Adresse /stream mit dem Raum als Parameter. */
test("opens the stream of the room", () => {
    openLiveConnection(ROOM_ID, ignore, ignore);

    expect(FakeEventSource.instances.length).toBe(1);
    expect(FakeEventSource.instances[0].url).toBe("/stream?roomId=" + ROOM_ID);
});

/** Aus dem JSON im Feld data wird eine Nachricht für die Oberfläche. */
test("passes every message on", () => {
    const received: ChatMessage[] = [];
    openLiveConnection(ROOM_ID, (message) => received.push(message), ignore);
    const sentMessage: ChatMessage = {
        id: "1",
        roomId: ROOM_ID,
        senderId: "sender-1",
        senderName: "Zoë",
        content: "Grüezi",
        sentAt: "2026-12-16T10:00:00Z",
    };

    const data = JSON.stringify(sentMessage);
    FakeEventSource.instances[0].simulateMessage(data);

    expect(received).toEqual([sentMessage]);
});

/** Die Oberfläche erfährt, wann die Verbindung steht und wann sie abbricht. */
test("reports the status of the connection", () => {
    const statuses: ConnectionStatus[] = [];
    openLiveConnection(ROOM_ID, ignore, (status) => statuses.push(status));
    const source = FakeEventSource.instances[0];

    source.simulateOpen();
    source.simulateError(FakeEventSource.CONNECTING);

    expect(statuses).toEqual(["connecting", "connected", "reconnecting"]);
});

/** S4: Die zurückgegebene Funktion schliesst den Stream. */
test("closes the stream", () => {
    const close = openLiveConnection(ROOM_ID, ignore, ignore);

    close();

    expect(FakeEventSource.instances[0].readyState).toBe(FakeEventSource.CLOSED);
});

/** S5: Versucht der Browser es selbst wieder, öffnen wir keinen zweiten Stream. */
test("leaves the reconnect to the browser while it is still trying", () => {
    openLiveConnection(ROOM_ID, ignore, ignore);

    FakeEventSource.instances[0].simulateError(FakeEventSource.CONNECTING);
    vi.advanceTimersByTime(RECONNECT_DELAY_MILLIS * 5);

    expect(FakeEventSource.instances.length).toBe(1);
});

/** S5: Hat der Browser aufgegeben (502 oder 410), öffnen wir nach 2 s selbst neu. */
test("opens a new stream after the browser has given up", () => {
    openLiveConnection(ROOM_ID, ignore, ignore);

    FakeEventSource.instances[0].simulateError(FakeEventSource.CLOSED);
    vi.advanceTimersByTime(RECONNECT_DELAY_MILLIS - 1);
    const streamsBeforeTheDelayIsOver = FakeEventSource.instances.length;
    vi.advanceTimersByTime(1);

    expect(streamsBeforeTheDelayIsOver).toBe(1);
    expect(FakeEventSource.instances.length).toBe(2);
    expect(FakeEventSource.instances[1].url).toBe("/stream?roomId=" + ROOM_ID);
});

/** S5: Auch der zweite, dritte, ... Versuch scheitert, solange der Dienst unten ist. */
test("keeps trying until a stream opens", () => {
    openLiveConnection(ROOM_ID, ignore, ignore);

    FakeEventSource.instances[0].simulateError(FakeEventSource.CLOSED);
    vi.advanceTimersByTime(RECONNECT_DELAY_MILLIS);
    FakeEventSource.instances[1].simulateError(FakeEventSource.CLOSED);
    vi.advanceTimersByTime(RECONNECT_DELAY_MILLIS);

    expect(FakeEventSource.instances.length).toBe(3);
});

/** S4: Nach dem Schliessen kommt keine Neuverbindung mehr, auch keine geplante. */
test("does not reconnect after it was closed", () => {
    const close = openLiveConnection(ROOM_ID, ignore, ignore);
    FakeEventSource.instances[0].simulateError(FakeEventSource.CLOSED);

    close();
    vi.advanceTimersByTime(RECONNECT_DELAY_MILLIS * 5);

    expect(FakeEventSource.instances.length).toBe(1);
});
