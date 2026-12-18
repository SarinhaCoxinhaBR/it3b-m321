import { expect, test } from "vitest";
import { addHistory, addMessage, canSend, type ChatMessage } from "./messages";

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

/** S2: Der Verlauf steht vor dem, was schon aus dem Stream da ist. */
test("puts the history in front of the messages from the stream", () => {
    const fromHistory = messageWithId("1");
    const fromStream = messageWithId("2");

    const messages = addHistory([fromStream], [fromHistory]);

    expect(messages).toEqual([fromHistory, fromStream]);
});

/** S2: Steht eine Nachricht im Verlauf und im Stream, bleibt sie ein Mal. */
test("keeps a message only once when it is in the history and in the stream", () => {
    const first = messageWithId("1");
    const second = messageWithId("2");
    const secondFromStream = messageWithId("2");

    const messages = addHistory([secondFromStream], [first, second]);

    expect(messages).toEqual([first, second]);
});

/** Ein leerer Verlauf lässt die Nachrichten aus dem Stream stehen. */
test("keeps the messages from the stream when the history is empty", () => {
    const fromStream = messageWithId("1");

    const messages = addHistory([fromStream], []);

    expect(messages).toEqual([fromStream]);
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
