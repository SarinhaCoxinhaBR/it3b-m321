import { useState, type FormEvent } from "react";
import { sendMessage, type OutgoingMessage } from "./chatApi";
import { canSend } from "./messages";

/** Was MessageInput braucht, um eine Nachricht abzuschicken. */
type MessageInputProps = {
    roomId: string;
    senderId: string;
    senderName: string;
};

// Eine Meldung für jeden Fehler: Für die Person zählt nur, dass nichts gesendet wurde.
const SEND_FAILED_TEXT = "Nachricht nicht gesendet. Dein Text ist noch da, versuch es nochmals.";

/**
 * Das Eingabefeld mit dem Knopf «Senden».
 *
 * Die Nachricht wird hier nicht selbst in die Liste gesetzt. Sie erscheint
 * erst, wenn sie über den Stream zurückkommt, genau wie bei allen anderen.
 */
export function MessageInput(props: MessageInputProps) {
    const [text, setText] = useState("");
    const [errorText, setErrorText] = useState("");
    const [sending, setSending] = useState(false);

    const hasName = canSend(props.senderName);
    const readyToSend = hasName && canSend(text) && !sending;

    /** Läuft beim Klick auf «Senden» und bei Enter im Eingabefeld. */
    async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
        // Ohne diese Zeile schickt der Browser das Formular selbst ab und
        // lädt dabei die ganze Seite neu.
        event.preventDefault();
        if (!readyToSend) {
            return;
        }

        const message: OutgoingMessage = {
            roomId: props.roomId,
            senderId: props.senderId,
            senderName: props.senderName,
            content: text,
        };
        setSending(true);
        const accepted = await sendMessage(message);
        setSending(false);

        if (accepted) {
            setText("");
            setErrorText("");
        } else {
            // S7: Hier steht kein setText(""). Der Text bleibt im Feld, und
            // die Person kann es nochmals versuchen, ohne neu zu tippen.
            setErrorText(SEND_FAILED_TEXT);
        }
    }

    /** Übernimmt jeden Tastendruck. Eine alte Fehlermeldung verschwindet dabei. */
    function handleTextChange(newText: string): void {
        setText(newText);
        setErrorText("");
    }

    let hint = null;
    if (!hasName) {
        hint = <p className="hint">Gib oben zuerst deinen Namen ein.</p>;
    }
    let error = null;
    if (errorText !== "") {
        error = (
            <p className="error" role="alert">
                {errorText}
            </p>
        );
    }

    return (
        <form className="input" onSubmit={handleSubmit}>
            {hint}
            {error}
            <div className="input-row">
                <input
                    type="text"
                    aria-label="Nachricht"
                    placeholder="Nachricht schreiben"
                    value={text}
                    onChange={(event) => handleTextChange(event.target.value)}
                />
                <button type="submit" disabled={!readyToSend}>
                    Senden
                </button>
            </div>
        </form>
    );
}
