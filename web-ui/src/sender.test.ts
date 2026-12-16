import { beforeEach, expect, test } from "vitest";
import { loadSenderId, loadSenderName, saveSenderName } from "./sender";

// Jeder Test beginnt wie ein frisch geöffneter Tab.
beforeEach(() => {
    sessionStorage.clear();
});

/** Die ID bleibt gleich, auch wenn die Seite neu geladen wird. */
test("returns the same sender id every time", () => {
    const firstId = loadSenderId();
    const secondId = loadSenderId();

    expect(secondId).toBe(firstId);
});

/** Der chat-service verlangt keine bestimmte Form, aber die ID darf nicht leer sein. */
test("creates a sender id that is not empty", () => {
    const senderId = loadSenderId();

    expect(senderId.length).toBeGreaterThan(0);
});

/** In einem neuen Tab ist noch kein Name bekannt. */
test("has no sender name at first", () => {
    expect(loadSenderName()).toBe("");
});

/** Ein gespeicherter Name ist nach dem Neuladen wieder da. */
test("remembers the sender name", () => {
    saveSenderName("Zoë");

    expect(loadSenderName()).toBe("Zoë");
});
