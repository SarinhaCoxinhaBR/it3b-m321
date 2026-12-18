import { useEffect, useState } from "react";
import { loadHistory } from "./chatApi";
import { openLiveConnection, type ConnectionStatus } from "./liveConnection";
import { MessageInput } from "./MessageInput";
import { MessageList } from "./MessageList";
import { addHistory, addMessage, type ChatMessage } from "./messages";
import type { Room } from "./rooms";

/** Was ChatRoom von App bekommt: den Raum und wer schreibt. */
type ChatRoomProps = {
    room: Room;
    senderId: string;
    senderName: string;
};

/** Der Text, den die Oberfläche zum Zustand der Verbindung zeigt. */
function statusText(status: ConnectionStatus): string {
    if (status === "connected") {
        return "verbunden";
    }
    if (status === "connecting") {
        return "verbinde …";
    }
    return "Verbindung unterbrochen, verbinde neu …";
}

/** Die Meldung, wenn der Verlauf nicht geladen werden konnte. */
const HISTORY_FAILED_TEXT = "Der Verlauf konnte nicht geladen werden. Neue Nachrichten erscheinen trotzdem.";

/**
 * Ein geöffneter Raum: lädt den Verlauf, hält den Stream offen, sammelt die
 * Nachrichten und zeigt Liste und Eingabefeld.
 *
 * App gibt diesem Bauteil den Raum als key. Bei einem anderen Raum wirft React
 * deshalb das ganze Bauteil weg und baut ein neues: mit leerer Liste und
 * eigenem Stream. Beim Wegwerfen läuft das Aufräumen des Effekts unten (S4).
 */
export function ChatRoom(props: ChatRoomProps) {
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [status, setStatus] = useState<ConnectionStatus>("connecting");
    const [historyFailed, setHistoryFailed] = useState(false);
    const roomId = props.room.id;

    // Läuft ein Mal, nachdem das Bauteil zum ersten Mal gezeichnet ist.
    useEffect(() => {
        /** Setzt eine Nachricht aus dem Stream in die angezeigte Liste. */
        function showMessage(message: ChatMessage): void {
            // setMessages bekommt eine Funktion, weil mehrere Nachrichten kurz
            // nacheinander kommen können: React gibt ihr immer die neueste Liste.
            setMessages((currentMessages) => addMessage(currentMessages, message));
        }

        /** S2: Holt den Verlauf und setzt ihn vor die Nachrichten aus dem Stream. */
        async function showHistory(): Promise<void> {
            const history = await loadHistory(roomId);
            if (history === null) {
                setHistoryFailed(true);
                return;
            }
            setMessages((currentMessages) => addHistory(currentMessages, history));
        }

        // Der Stream öffnet sofort und wartet nicht auf den Verlauf. Würde er
        // erst nach dem Laden geöffnet, ginge eine Nachricht verloren, die in
        // dieser Zeit eintrifft: Sie stünde weder im Verlauf noch im Stream.
        const closeConnection = openLiveConnection(roomId, showMessage, setStatus);
        showHistory();

        // S4: Diese Funktion ruft React auf, wenn das Bauteil verschwindet,
        // also beim Raumwechsel. Sie schliesst den Stream des alten Raums.
        return closeConnection;
    }, [roomId]);

    let historyHint = null;
    if (historyFailed) {
        historyHint = <p className="hint history-hint">{HISTORY_FAILED_TEXT}</p>;
    }

    return (
        <main className="chat">
            <header className="chat-header">
                <h2>{props.room.name}</h2>
                <span className={"status " + status}>{statusText(status)}</span>
            </header>
            {historyHint}
            <MessageList messages={messages} ownSenderId={props.senderId} />
            <MessageInput roomId={roomId} senderId={props.senderId} senderName={props.senderName} />
        </main>
    );
}
