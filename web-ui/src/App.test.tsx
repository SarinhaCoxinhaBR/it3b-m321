import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import type { ChatMessage } from "./messages";
import { ROOMS } from "./rooms";
import { FakeEventSource } from "./testing/FakeEventSource";

// Vor jedem Test: EventSource durch die Attrappe ersetzen und so tun, als
// wäre der Tab frisch geöffnet.
beforeEach(() => {
    FakeEventSource.reset();
    vi.stubGlobal("EventSource", FakeEventSource);
    sessionStorage.clear();
});

// Nach jedem Test die gerenderte Seite wegräumen, sonst sieht der nächste
// Test noch die Elemente des vorherigen.
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/** Spielt den Server: Am Stream mit dieser Nummer kommt eine Nachricht an. */
function receiveMessage(streamIndex: number, id: string, content: string): void {
    const message: ChatMessage = {
        id: id,
        roomId: ROOMS[0].id,
        senderId: "someone-else",
        senderName: "Zoë",
        content: content,
        sentAt: "2026-12-16T10:00:00Z",
    };
    const data = JSON.stringify(message);
    const stream = FakeEventSource.instances[streamIndex];
    // act sagt React: Hier ändert sich etwas, zeichne danach neu.
    act(() => {
        stream.simulateMessage(data);
    });
}

/** Beim Start ist der erste Raum offen, und sein Stream läuft. */
test("opens the stream of the first room", () => {
    render(<App />);

    expect(FakeEventSource.instances.length).toBe(1);
    expect(FakeEventSource.instances[0].url).toBe("/stream?roomId=" + ROOMS[0].id);
});

/** Der Weg einer Nachricht endet hier: Sie steht in der Seite. */
test("shows a message from the stream", () => {
    render(<App />);

    receiveMessage(0, "1", "Grüezi mitenand");

    const shownMessage = screen.getByText("Grüezi mitenand");
    expect(shownMessage.textContent).toBe("Grüezi mitenand");
});

/** S5: Kommt dieselbe Nachricht zweimal, steht sie trotzdem nur einmal da. */
test("shows a message only once when it arrives twice", () => {
    render(<App />);

    receiveMessage(0, "1", "Grüezi mitenand");
    receiveMessage(0, "1", "Grüezi mitenand");

    const shownMessages = screen.getAllByText("Grüezi mitenand");
    expect(shownMessages.length).toBe(1);
});

/** S4: Der Raumwechsel schliesst den alten Stream und öffnet den neuen. */
test("closes the old stream and opens the new one when the room changes", () => {
    render(<App />);
    const otherRoomButton = screen.getByRole("button", { name: ROOMS[1].name });

    fireEvent.click(otherRoomButton);

    expect(FakeEventSource.instances.length).toBe(2);
    expect(FakeEventSource.instances[0].readyState).toBe(FakeEventSource.CLOSED);
    expect(FakeEventSource.instances[1].url).toBe("/stream?roomId=" + ROOMS[1].id);
});

/** S4: Die Nachrichten des alten Raums stehen nach dem Wechsel nicht mehr da. */
test("does not show the messages of the old room after the room changes", () => {
    render(<App />);
    receiveMessage(0, "1", "Grüezi mitenand");
    const otherRoomButton = screen.getByRole("button", { name: ROOMS[1].name });

    fireEvent.click(otherRoomButton);

    const oldMessage = screen.queryByText("Grüezi mitenand");
    expect(oldMessage).toBeNull();
});

/** Der Name übersteht das Neuladen der Seite, weil er im sessionStorage liegt. */
test("remembers the name that was typed in", () => {
    render(<App />);
    const nameField = screen.getByLabelText("Dein Name");

    fireEvent.change(nameField, { target: { value: "Zoë" } });

    expect(sessionStorage.getItem("relay.senderName")).toBe("Zoë");
});
