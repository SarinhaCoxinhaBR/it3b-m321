import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { App } from "./App";
import { FakeEventSource } from "./testing/FakeEventSource";

/** Spielt den chat-service für GET /messages: ein leerer Verlauf. */
function answerWithEmptyHistory() {
    const response = {
        status: 200,
        json: () => Promise.resolve([]),
    };
    return Promise.resolve(response);
}

// Vor jedem Test: EventSource und fetch durch Attrappen ersetzen und so tun,
// als hätte in diesem Browser noch niemand einen Modus gewählt.
beforeEach(() => {
    FakeEventSource.reset();
    vi.stubGlobal("EventSource", FakeEventSource);
    vi.stubGlobal("fetch", vi.fn(answerWithEmptyHistory));
    sessionStorage.clear();
    localStorage.clear();
});

// Nach jedem Test die gerenderte Seite wegräumen.
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/** Zeichnet die App und wartet, bis der Verlauf des ersten Raums geladen ist. */
async function renderApp(): Promise<void> {
    await act(async () => {
        render(<App />);
    });
}

/** Liest die Klassen des äussersten Elements der App. Dort steht der Modus. */
function appClassName(): string {
    const app = document.querySelector(".app");
    if (app === null) {
        return "";
    }
    return app.className;
}

/** Ohne gespeicherte Wahl ist die Seite hell. */
test("starts in the light theme", async () => {
    await renderApp();

    expect(appClassName()).toBe("app");
});

/** Ein Klick auf den Knopf schaltet in den dunklen Modus und merkt sich das. */
test("switches to the dark theme and remembers it", async () => {
    await renderApp();
    const toggle = screen.getByRole("button", { name: "Dunkler Modus" });

    fireEvent.click(toggle);

    expect(appClassName()).toBe("app dark");
    expect(localStorage.getItem("relay.theme")).toBe("dark");
});

/** Im dunklen Modus bietet der Knopf den Weg zurück an. */
test("switches back to the light theme", async () => {
    await renderApp();
    const toggle = screen.getByRole("button", { name: "Dunkler Modus" });
    fireEvent.click(toggle);
    const toggleBack = screen.getByRole("button", { name: "Heller Modus" });

    fireEvent.click(toggleBack);

    expect(appClassName()).toBe("app");
    expect(localStorage.getItem("relay.theme")).toBe("light");
});

/** Wer dunkel gewählt hat, sieht die Seite beim nächsten Besuch gleich dunkel. */
test("starts in the dark theme when it was chosen before", async () => {
    localStorage.setItem("relay.theme", "dark");

    await renderApp();

    expect(appClassName()).toBe("app dark");
});
