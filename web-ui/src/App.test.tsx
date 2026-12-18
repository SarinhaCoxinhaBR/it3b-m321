import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import type { ChatMessage } from "./messages";
import { ROOMS } from "./rooms";
import { FakeEventSource } from "./testing/FakeEventSource";

// Was der Server als Verlauf zurückgibt. Jeder Test beginnt mit einem leeren
// Verlauf und kann die Liste vor dem Rendern füllen.
let storedHistory: ChatMessage[] = [];

// Der Statuscode der Antwort auf GET /messages. 503 heisst: Datenbank weg.
let historyStatus = 200;

/**
 * Spielt den chat-service für GET /messages. Die Antwort hat nur, was
 * loadHistory braucht: den Statuscode und json().
 */
function answerHistoryRequest() {
    const response = {
        status: historyStatus,
        json: () => Promise.resolve(storedHistory),
    };
    return Promise.resolve(response);
}

// Vor jedem Test: EventSource und fetch durch Attrappen ersetzen und so tun,
// als wäre der Tab frisch geöffnet.
beforeEach(() => {
    FakeEventSource.reset();
    storedHistory = [];
    historyStatus = 200;
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal("fetch", vi.fn(answerHistoryRequest));
    sessionStorage.clear();
});

// Nach jedem Test die gerenderte Seite wegräumen, sonst sieht der nächste
// Test noch die Elemente des vorherigen.
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/** Baut eine Nachricht im ersten Raum. */
function messageInFirstRoom(id: string, content: string): ChatMessage {
    return {
        id: id,
        roomId: ROOMS[0].id,
        senderId: "someone-else",
        senderName: "Zoë",
        content: content,
        sentAt: "2026-12-16T10:00:00Z",
    };
}

/**
 * Zeichnet die App und wartet, bis der Verlauf des ersten Raums geladen ist.
 * Das async act sagt React: Warte auch auf das, was erst nach der Antwort
 * des Servers passiert.
 */
async function renderApp(): Promise<void> {
    await act(async () => {
        render(<App />);
    });
}

/** Klickt auf einen Raum und wartet, bis dessen Verlauf geladen ist. */
async function openRoom(roomName: string): Promise<void> {
    const roomButton = screen.getByRole("button", { name: roomName });
    await act(async () => {
        fireEvent.click(roomButton);
    });
}

/** Spielt den Server: Am Stream mit dieser Nummer kommt eine Nachricht an. */
function receiveMessage(streamIndex: number, id: string, content: string): void {
    const message = messageInFirstRoom(id, content);
    const data = JSON.stringify(message);
    const stream = FakeEventSource.instances[streamIndex];
    // act sagt React: Hier ändert sich etwas, zeichne danach neu.
    act(() => {
        stream.simulateMessage(data);
    });
}

/** Liest die Texte aller angezeigten Nachrichten, von oben nach unten. */
function shownContents(): string[] {
    const contents: string[] = [];
    const elements = document.querySelectorAll(".message .content");
    for (const element of elements) {
        contents.push(element.textContent ?? "");
    }
    return contents;
}

/** Beim Start ist der erste Raum offen, und sein Stream läuft. */
test("opens the stream of the first room", async () => {
    await renderApp();

    expect(FakeEventSource.instances.length).toBe(1);
    expect(FakeEventSource.instances[0].url).toBe("/stream?roomId=" + ROOMS[0].id);
});

/** S2: Beim Öffnen eines Raums holt die Oberfläche dessen Verlauf. */
test("requests the history of the first room", async () => {
    await renderApp();

    expect(fetch).toHaveBeenCalledWith("/messages?roomId=" + ROOMS[0].id);
});

/** S2: Der Verlauf steht in der Seite, die älteste Nachricht zuoberst. */
test("shows the history with the oldest message first", async () => {
    storedHistory = [messageInFirstRoom("1", "zuerst"), messageInFirstRoom("2", "danach")];

    await renderApp();

    expect(shownContents()).toEqual(["zuerst", "danach"]);
});

/** S2: Was live ankommt, steht unter dem Verlauf. */
test("shows a live message below the history", async () => {
    storedHistory = [messageInFirstRoom("1", "aus dem Verlauf")];
    await renderApp();

    receiveMessage(0, "2", "gerade eben");

    expect(shownContents()).toEqual(["aus dem Verlauf", "gerade eben"]);
});

/** S2 und S3: Steht eine Nachricht im Verlauf und kommt sie live, ist sie ein Mal da. */
test("shows a message only once when it is in the history and arrives live", async () => {
    storedHistory = [messageInFirstRoom("1", "Grüezi mitenand")];
    await renderApp();

    receiveMessage(0, "1", "Grüezi mitenand");

    expect(shownContents()).toEqual(["Grüezi mitenand"]);
});

/** Ohne Datenbank gibt es eine Meldung, und live geht es trotzdem weiter. */
test("shows a hint when the history cannot be loaded and still shows live messages", async () => {
    historyStatus = 503;
    await renderApp();

    receiveMessage(0, "1", "trotzdem da");

    const hint = screen.getByText(/Der Verlauf konnte nicht geladen werden/);
    expect(hint).not.toBeNull();
    expect(shownContents()).toEqual(["trotzdem da"]);
});

/** Der Weg einer Nachricht endet hier: Sie steht in der Seite. */
test("shows a message from the stream", async () => {
    await renderApp();

    receiveMessage(0, "1", "Grüezi mitenand");

    const shownMessage = screen.getByText("Grüezi mitenand");
    expect(shownMessage.textContent).toBe("Grüezi mitenand");
});

/** S5: Kommt dieselbe Nachricht zweimal, steht sie trotzdem nur einmal da. */
test("shows a message only once when it arrives twice", async () => {
    await renderApp();

    receiveMessage(0, "1", "Grüezi mitenand");
    receiveMessage(0, "1", "Grüezi mitenand");

    const shownMessages = screen.getAllByText("Grüezi mitenand");
    expect(shownMessages.length).toBe(1);
});

/** S4: Der Raumwechsel schliesst den alten Stream und öffnet den neuen. */
test("closes the old stream and opens the new one when the room changes", async () => {
    await renderApp();

    await openRoom(ROOMS[1].name);

    expect(FakeEventSource.instances.length).toBe(2);
    expect(FakeEventSource.instances[0].readyState).toBe(FakeEventSource.CLOSED);
    expect(FakeEventSource.instances[1].url).toBe("/stream?roomId=" + ROOMS[1].id);
});

/** S2 und S4: Nach dem Raumwechsel holt die Oberfläche den Verlauf des neuen Raums. */
test("requests the history of the new room when the room changes", async () => {
    await renderApp();

    await openRoom(ROOMS[1].name);

    expect(fetch).toHaveBeenLastCalledWith("/messages?roomId=" + ROOMS[1].id);
});

/** S4: Die Nachrichten des alten Raums stehen nach dem Wechsel nicht mehr da. */
test("does not show the messages of the old room after the room changes", async () => {
    await renderApp();
    receiveMessage(0, "1", "Grüezi mitenand");

    await openRoom(ROOMS[1].name);

    const oldMessage = screen.queryByText("Grüezi mitenand");
    expect(oldMessage).toBeNull();
});

/** Der Name übersteht das Neuladen der Seite, weil er im sessionStorage liegt. */
test("remembers the name that was typed in", async () => {
    await renderApp();
    const nameField = screen.getByLabelText("Dein Name");

    fireEvent.change(nameField, { target: { value: "Zoë" } });

    expect(sessionStorage.getItem("relay.senderName")).toBe("Zoë");
});
