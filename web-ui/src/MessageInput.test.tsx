import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { MessageInput } from "./MessageInput";

// Nach jedem Test die gerenderte Seite wegräumen und das echte fetch einsetzen.
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/** Ersetzt fetch durch eine Attrappe, die mit diesem Statuscode antwortet. */
function stubFetchWithStatus(status: number) {
    const response = new Response(null, { status: status });
    const fetchStub = vi.fn().mockResolvedValue(response);
    vi.stubGlobal("fetch", fetchStub);
    return fetchStub;
}

/** Zeichnet das Eingabefeld und tippt einen Text hinein. */
function renderWithText(senderName: string, text: string): HTMLInputElement {
    render(<MessageInput roomId="room-1" senderId="sender-1" senderName={senderName} />);
    const textField = screen.getByLabelText("Nachricht") as HTMLInputElement;
    fireEvent.change(textField, { target: { value: text } });
    return textField;
}

/** Klickt auf den Knopf «Senden». */
function clickSend(): void {
    const sendButton = screen.getByRole("button", { name: "Senden" });
    fireEvent.click(sendButton);
}

/** Der Klick auf «Senden» schickt Raum, Absender und Text an den Server. */
test("sends room, sender and text", async () => {
    const fetchStub = stubFetchWithStatus(202);
    const textField = renderWithText("Zoë", "Grüezi");

    clickSend();
    await waitFor(() => expect(textField.value).toBe(""));

    const sentOptions = fetchStub.mock.calls[0][1];
    const sentMessage = JSON.parse(sentOptions.body);
    const expectedMessage = { roomId: "room-1", senderId: "sender-1", senderName: "Zoë", content: "Grüezi" };
    expect(sentMessage).toEqual(expectedMessage);
});

/** Nach einem 202 ist das Feld leer und bereit für die nächste Nachricht. */
test("clears the text after the server accepted the message", async () => {
    stubFetchWithStatus(202);
    const textField = renderWithText("Zoë", "Grüezi");

    clickSend();

    await waitFor(() => expect(textField.value).toBe(""));
    expect(screen.queryByRole("alert")).toBeNull();
});

/** S7: Schlägt das Senden fehl, bleibt der Text stehen und eine Meldung erscheint. */
test("keeps the text and shows an error when sending fails", async () => {
    stubFetchWithStatus(503);
    const textField = renderWithText("Zoë", "Grüezi");

    clickSend();

    const error = await screen.findByRole("alert");
    expect(error.textContent).toBe("Nachricht nicht gesendet. Dein Text ist noch da, versuch es nochmals.");
    expect(textField.value).toBe("Grüezi");
});

/** S7: Dasselbe, wenn gar keine Antwort kommt (kein Netz, Gateway weg). */
test("keeps the text when there is no answer at all", async () => {
    const networkError = new TypeError("Failed to fetch");
    const fetchStub = vi.fn().mockRejectedValue(networkError);
    vi.stubGlobal("fetch", fetchStub);
    const textField = renderWithText("Zoë", "Grüezi");

    clickSend();

    await screen.findByRole("alert");
    expect(textField.value).toBe("Grüezi");
});

/** Wer weitertippt, hat die Meldung gelesen: Sie verschwindet. */
test("hides the error as soon as the text changes", async () => {
    stubFetchWithStatus(503);
    const textField = renderWithText("Zoë", "Grüezi");
    clickSend();
    await screen.findByRole("alert");

    fireEvent.change(textField, { target: { value: "Grüezi!" } });

    expect(screen.queryByRole("alert")).toBeNull();
});

/** Ohne Text gibt es nichts zu senden: Der Knopf ist gesperrt. */
test("disables the button while the text is empty", () => {
    renderWithText("Zoë", "   ");

    const button = screen.getByRole("button", { name: "Senden" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
});

/** Ohne Namen würde der Server mit 400 antworten: gesperrt, mit Hinweis. */
test("disables the button and gives a hint while there is no name", () => {
    renderWithText("", "Grüezi");

    const button = screen.getByRole("button", { name: "Senden" }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    const hint = screen.getByText("Gib oben zuerst deinen Namen ein.");
    expect(hint.textContent).toBe("Gib oben zuerst deinen Namen ein.");
});
