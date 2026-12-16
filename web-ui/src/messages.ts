/**
 * Eine Nachricht, so wie der chat-service sie im Feld data des Streams schickt.
 * Die Namen der Felder gibt der Server vor (docs/spec-live-zustellung.md 1.1).
 */
export type ChatMessage = {
    id: string;
    roomId: string;
    senderId: string;
    senderName: string;
    content: string;
    sentAt: string;
};

/**
 * Hängt eine Nachricht an die Liste an und gibt die neue Liste zurück.
 *
 * Steht die Nachricht schon in der Liste, kommt die Liste unverändert zurück.
 * So erscheint keine Nachricht doppelt, auch wenn der Server sie nach einer
 * Neuverbindung noch einmal schickt (S5).
 *
 * Die alte Liste wird nie verändert: React merkt nur an einer neuen Liste,
 * dass es die Seite neu zeichnen muss.
 */
export function addMessage(messages: ChatMessage[], newMessage: ChatMessage): ChatMessage[] {
    for (const message of messages) {
        if (message.id === newMessage.id) {
            return messages;
        }
    }
    const longerList = [...messages, newMessage];
    return longerList;
}

/**
 * Darf dieser Text gesendet werden? Einen leeren Text oder nur Leerzeichen
 * lehnt der Server mit 400 ab, also schicken wir ihn gar nicht erst.
 */
export function canSend(text: string): boolean {
    const trimmedText = text.trim();
    return trimmedText.length > 0;
}
