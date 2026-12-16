import { expect, test } from "vitest";
import { addMessage, canSend, type ChatMessage } from "./messages";

/** Baut eine Nachricht für die Tests. Nur die ID unterscheidet sie. */
function messageWithId(id: string): ChatMessage {
    return {
        id: id,
        roomId: "room-1",
        senderId: "sender-1",
        senderName: "Zoë",
        content: "Grüezi",
        sentAt: "2026-12-16T10:00:00Z",
    };
}

/** Eine neue Nachricht kommt ans Ende der Liste. */
test("appends a new message at the end", () => {
    const first = messageWithId("1");
    const second = messageWithId("2");

    const messages = addMessage([first], second);

    expect(messages).toEqual([first, second]);
});

/** S5: Dieselbe ID ein zweites Mal ändert die Liste nicht. */
test("ignores a message that is already in the list", () => {
    const first = messageWithId("1");
    const sameAgain = messageWithId("1");
    const messagesBefore = [first];

    const messagesAfter = addMessage(messagesBefore, sameAgain);

    expect(messagesAfter).toBe(messagesBefore);
});

/** Die alte Liste bleibt, wie sie war: React braucht eine neue Liste. */
test("does not change the old list", () => {
    const messagesBefore = [messageWithId("1")];

    addMessage(messagesBefore, messageWithId("2"));

    expect(messagesBefore.length).toBe(1);
});

/** Ein normaler Text darf gesendet werden. */
test("allows a text with content", () => {
    expect(canSend("Hallo")).toBe(true);
});

/** Leer oder nur Leerzeichen: Der Server würde mit 400 antworten. */
test("does not allow an empty text or only spaces", () => {
    expect(canSend("")).toBe(false);
    expect(canSend("   ")).toBe(false);
});
