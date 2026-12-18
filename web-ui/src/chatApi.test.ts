import { afterEach, expect, test, vi } from "vitest";
import { loadHistory, sendMessage, type OutgoingMessage } from "./chatApi";
import type { ChatMessage } from "./messages";

// Eine gültige Nachricht, die jeder Test schickt.
const MESSAGE: OutgoingMessage = {
    roomId: "3f2b1c4e-0000-0000-0000-000000000001",
    senderId: "sender-1",
    senderName: "Zoë",
    content: "Grüezi",
};

// Nach jedem Test wieder das echte fetch einsetzen.
afterEach(() => {
    vi.unstubAllGlobals();
});

/** Ersetzt fetch durch eine Attrappe, die mit diesem Statuscode antwortet. */
function stubFetchWithStatus(status: number) {
    const response = new Response(null, { status: status });
    const fetchStub = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchStub);
    return fetchStub;
}

/** Die Anfrage geht als POST mit JSON an die relative Adresse /messages. */
test("posts the message as JSON to /messages", async () => {
    const fetchStub = stubFetchWithStatus(202);

    await sendMessage(MESSAGE);

    const expectedBody = JSON.stringify(MESSAGE);
    const expectedOptions = {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: expectedBody,
    };
    expect(fetchStub).toHaveBeenCalledWith("/messages", expectedOptions);
});

/** 202 heisst: angenommen. */
test("returns true when the server accepts the message", async () => {
    stubFetchWithStatus(202);

    const accepted = await sendMessage(MESSAGE);

    expect(accepted).toBe(true);
});

/** S7: 400 (ungültig) und 503 (RabbitMQ weg) sind beide «nicht gesendet». */
test("returns false when the server rejects the message", async () => {
    stubFetchWithStatus(400);
    const acceptedWith400 = await sendMessage(MESSAGE);

    stubFetchWithStatus(503);
    const acceptedWith503 = await sendMessage(MESSAGE);

    expect(acceptedWith400).toBe(false);
    expect(acceptedWith503).toBe(false);
});

/** S7: Kommt gar keine Antwort, wirft fetch. Auch das ist «nicht gesendet». */
test("returns false when there is no answer at all", async () => {
    const networkError = new TypeError("Failed to fetch");
    const fetchStub = vi.fn().mockRejectedValue(networkError);
    vi.stubGlobal("fetch", fetchStub);

    const accepted = await sendMessage(MESSAGE);

    expect(accepted).toBe(false);
});

// Der Raum, dessen Verlauf die Tests holen.
const ROOM_ID = "3f2b1c4e-0000-0000-0000-000000000001";

/** S2: Der Verlauf kommt als GET von der relativen Adresse /messages. */
test("requests the history of the room from /messages", async () => {
    const response = new Response("[]", { status: 200 });
    const fetchStub = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchStub);

    await loadHistory(ROOM_ID);

    expect(fetchStub).toHaveBeenCalledWith("/messages?roomId=" + ROOM_ID);
});

/** S2: Bei 200 kommt die Liste so zurück, wie der Server sie geschickt hat. */
test("returns the messages of the history", async () => {
    const storedMessage: ChatMessage = {
        id: "1",
        roomId: ROOM_ID,
        senderId: "sender-1",
        senderName: "Zoë",
        content: "Grüezi",
        sentAt: "2026-12-18T08:00:00Z",
    };
    const body = JSON.stringify([storedMessage]);
    const response = new Response(body, { status: 200 });
    const fetchStub = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchStub);

    const history = await loadHistory(ROOM_ID);

    expect(history).toEqual([storedMessage]);
});

/** Ohne Datenbank antwortet der chat-service mit 503: kein Verlauf. */
test("returns null when the server cannot load the history", async () => {
    stubFetchWithStatus(503);

    const history = await loadHistory(ROOM_ID);

    expect(history).toBeNull();
});

/** Kommt gar keine Antwort, gibt es ebenfalls keinen Verlauf. */
test("returns null when there is no answer to the history request", async () => {
    const networkError = new TypeError("Failed to fetch");
    const fetchStub = vi.fn().mockRejectedValue(networkError);
    vi.stubGlobal("fetch", fetchStub);

    const history = await loadHistory(ROOM_ID);

    expect(history).toBeNull();
});
