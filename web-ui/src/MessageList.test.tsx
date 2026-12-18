import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import { MessageList } from "./MessageList";
import type { ChatMessage } from "./messages";

// Nach jedem Test die gerenderte Seite wegräumen.
afterEach(cleanup);

/** Baut eine Nachricht für die Tests. */
function messageWith(id: string, senderId: string, senderName: string, content: string): ChatMessage {
    return {
        id: id,
        roomId: "room-1",
        senderId: senderId,
        senderName: senderName,
        content: content,
        sentAt: "2026-12-16T10:00:00Z",
    };
}

/** Ein leerer Raum sagt das, statt einfach weiss zu bleiben. */
test("says that there are no messages yet", () => {
    render(<MessageList messages={[]} ownSenderId="me" />);

    const emptyText = screen.getByText("Noch keine Nachrichten in diesem Raum.");
    expect(emptyText.textContent).toBe("Noch keine Nachrichten in diesem Raum.");
});

/** Jede Nachricht zeigt, wer sie geschrieben hat und was drinsteht. */
test("shows sender and content of every message", () => {
    const messages = [messageWith("1", "zoe", "Zoë", "Grüezi"), messageWith("2", "ben", "Ben", "Hoi")];

    render(<MessageList messages={messages} ownSenderId="me" />);

    const expectedTexts = ["Zoë", "Grüezi", "Ben", "Hoi"];
    for (const expectedText of expectedTexts) {
        const element = screen.getByText(expectedText);
        expect(element.textContent).toBe(expectedText);
    }
});

/** S6: HTML im Text bleibt Text. Es entsteht kein Element und kein Skript. */
test("shows HTML in a message as plain text", () => {
    const htmlText = "<b>fett</b><script>alert(1)</script>";
    const messages = [messageWith("1", "zoe", "Zoë", htmlText)];

    const page = render(<MessageList messages={messages} ownSenderId="me" />);

    const shownMessage = screen.getByText(htmlText);
    expect(shownMessage.textContent).toBe(htmlText);
    expect(page.container.querySelector("b")).toBeNull();
    expect(page.container.querySelector("script")).toBeNull();
});

/** S6: Dasselbe gilt für den Namen, auch er kommt von fremden Leuten. */
test("shows HTML in a sender name as plain text", () => {
    const htmlName = "<img src=x onerror=alert(1)>";
    const messages = [messageWith("1", "zoe", htmlName, "Grüezi")];

    const page = render(<MessageList messages={messages} ownSenderId="me" />);

    const shownName = screen.getByText(htmlName);
    expect(shownName.textContent).toBe(htmlName);
    expect(page.container.querySelector("img")).toBeNull();
});

/** Eigene Nachrichten sehen anders aus als fremde. */
test("marks the own messages", () => {
    const messages = [messageWith("1", "me", "Ich", "von mir"), messageWith("2", "zoe", "Zoë", "von Zoë")];

    render(<MessageList messages={messages} ownSenderId="me" />);

    const ownItem = screen.getByText("von mir").closest("li");
    const otherItem = screen.getByText("von Zoë").closest("li");
    expect(ownItem?.className).toBe("message own");
    expect(otherItem?.className).toBe("message");
});

/** S2: Bei jeder Nachricht steht die Uhrzeit, zu der sie gesendet wurde. */
test("shows the time of every message as hours and minutes", () => {
    const messages = [messageWith("1", "zoe", "Zoë", "Grüezi")];

    const page = render(<MessageList messages={messages} ownSenderId="me" />);

    // Welche Stunde dasteht, hängt von der Zeitzone des Computers ab.
    // Geprüft wird deshalb die Form: zwei Ziffern, Doppelpunkt, zwei Ziffern.
    const time = page.container.querySelector(".time");
    expect(time?.textContent).toMatch(/^\d{2}:\d{2}$/);
});
