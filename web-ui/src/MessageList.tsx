import type { ChatMessage } from "./messages";

/** Die Nachrichten und die eigene ID, um eigene Nachrichten zu erkennen. */
type MessageListProps = {
    messages: ChatMessage[];
    ownSenderId: string;
};

/** Macht aus dem Zeitstempel des Servers eine Uhrzeit wie 14:05. */
function formatTime(sentAt: string): string {
    const date = new Date(sentAt);
    return date.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" });
}

/**
 * Zeigt die Nachrichten eines Raums, die älteste zuoberst.
 *
 * S6: Name und Text stehen in geschweiften Klammern. React setzt sie damit als
 * Text in die Seite, nie als HTML. Schickt jemand <script>, sehen die anderen
 * genau diese Zeichen, und nichts wird ausgeführt.
 */
export function MessageList(props: MessageListProps) {
    if (props.messages.length === 0) {
        return <p className="empty">Noch keine Nachrichten in diesem Raum.</p>;
    }

    const items = [];
    for (const message of props.messages) {
        const isOwn = message.senderId === props.ownSenderId;
        let className = "message";
        if (isOwn) {
            className = "message own";
        }
        const time = formatTime(message.sentAt);
        items.push(
            <li key={message.id} className={className}>
                <span className="sender">{message.senderName}</span>
                <span className="time">{time}</span>
                <p className="content">{message.content}</p>
            </li>,
        );
    }

    return (
        <div className="messages">
            <ul>{items}</ul>
        </div>
    );
}
