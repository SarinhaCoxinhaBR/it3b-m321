import { afterEach, expect, test, vi } from "vitest";
import { sendMessage, type OutgoingMessage } from "./chatApi";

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
