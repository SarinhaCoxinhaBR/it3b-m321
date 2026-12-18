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

/** Baut eine Nachricht mit einer bestimmten Sendezeit. */
function messageSentAt(id: string, sentAt: string): ChatMessage {
    const message = messageWithId(id);
    message.sentAt = sentAt;
    return message;
}

/** S5: Eine Nachricht aus der Lücke kommt zwischen die angezeigten, an ihren Platz. */
test("puts a message from the history between the shown messages by its time", () => {
    const beforeTheGap = messageSentAt("1", "2026-12-18T10:00:00Z");
    const fromTheGap = messageSentAt("2", "2026-12-18T10:00:05Z");
    const afterTheGap = messageSentAt("3", "2026-12-18T10:00:10Z");
    const shownMessages = [beforeTheGap, afterTheGap];
    const history = [beforeTheGap, fromTheGap, afterTheGap];

    const messages = addHistory(shownMessages, history);

    expect(messages).toEqual([beforeTheGap, fromTheGap, afterTheGap]);
});

/** S5: Eine angezeigte Nachricht, die älter ist als der Verlauf, bleibt zuoberst. */
test("keeps a shown message that is older than the history at the top", () => {
    const olderThanHistory = messageSentAt("1", "2026-12-18T09:00:00Z");
    const inHistory = messageSentAt("2", "2026-12-18T10:00:00Z");

    const messages = addHistory([olderThanHistory, inHistory], [inHistory]);

    expect(messages).toEqual([olderThanHistory, inHistory]);
});

/**
 * Weder die angezeigte Liste noch der Verlauf werden verändert. Der Verlauf
 * steht hier absichtlich verkehrt herum: Ohne die Kopie in addHistory würde
 * sort() ihn umdrehen.
 */
test("does not change the shown list or the history", () => {
    const newer = messageSentAt("2", "2026-12-18T10:00:10Z");
    const older = messageSentAt("1", "2026-12-18T10:00:00Z");
    const shownMessages = [newer];
    const history = [newer, older];

    addHistory(shownMessages, history);

    expect(shownMessages).toEqual([newer]);
    expect(history).toEqual([newer, older]);
});

/** S2: Der Verlauf ist älter als die Nachrichten aus dem Stream und steht darum davor. */
test("puts the older history in front of the messages from the stream", () => {
    const fromHistory = messageSentAt("1", "2026-12-18T10:00:00Z");
    const fromStream = messageSentAt("2", "2026-12-18T10:00:10Z");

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
