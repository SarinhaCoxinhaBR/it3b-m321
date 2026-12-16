/** Alles, was der chat-service für eine neue Nachricht verlangt. */
export type OutgoingMessage = {
    roomId: string;
    senderId: string;
    senderName: string;
    content: string;
};

/**
 * Schickt eine Nachricht an den chat-service.
 *
 * Die Adresse "/messages" hat keinen Hostnamen. Der Browser schickt die Anfrage
 * deshalb dorthin, wo er die Seite geladen hat: an das Gateway. Weil Seite und
 * Anfrage denselben Ursprung haben, braucht es kein CORS (S1).
 *
 * @returns true, wenn der Server die Nachricht mit 202 angenommen hat. false
 *          bei jeder anderen Antwort (400, 502, 503) und wenn keine Antwort kommt.
 */
export async function sendMessage(message: OutgoingMessage): Promise<boolean> {
    const body = JSON.stringify(message);
    try {
        const response = await fetch("/messages", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: body,
        });
        return response.status === 202;
    } catch {
        // fetch wirft nur, wenn gar keine Antwort kam, zum Beispiel ohne Netz.
        return false;
    }
}
