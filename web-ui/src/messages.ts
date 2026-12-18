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
 * Vergleicht zwei Nachrichten nach ihrer Sendezeit. sort() braucht diese
 * Funktion: Eine negative Zahl heisst, die erste Nachricht ist die ältere.
 */
function compareBySentAt(first: ChatMessage, second: ChatMessage): number {
    const firstTime = Date.parse(first.sentAt);
    const secondTime = Date.parse(second.sentAt);
    return firstTime - secondTime;
}

/**
 * Führt den Verlauf und die angezeigten Nachrichten zusammen: jede Nachricht
 * ein Mal, die älteste zuerst (S2, S5).
 *
 * Der Stream ist offen, bevor der Verlauf geladen ist. Eine Nachricht kann
 * deshalb in beiden stehen. addMessage lässt sie nur einmal durch.
 *
 * Sortiert wird, weil der Verlauf auch nach einer Neuverbindung geholt wird
 * (S5). Dann enthält er Nachrichten aus der Lücke, und die gehören zwischen
 * die schon angezeigten, nicht davor und nicht ans Ende.
 *
 * @param messages was die Seite im Moment zeigt
 * @param history  der Verlauf vom Server, die älteste Nachricht zuerst
 */
export function addHistory(messages: ChatMessage[], history: ChatMessage[]): ChatMessage[] {
    let merged = history;
    for (const message of messages) {
        merged = addMessage(merged, message);
    }
    // sort() verändert die Liste, auf der es läuft. Kommt nichts Neues dazu,
    // ist merged noch der Verlauf des Aufrufers. Darum zuerst eine Kopie.
    const sorted = [...merged];
    sorted.sort(compareBySentAt);
    return sorted;
}

/**
 * Darf dieser Text gesendet werden? Einen leeren Text oder nur Leerzeichen
 * lehnt der Server mit 400 ab, also schicken wir ihn gar nicht erst.
 */
export function canSend(text: string): boolean {
    const trimmedText = text.trim();
    return trimmedText.length > 0;
}
