// Unter diesen Namen liegen die Werte im sessionStorage des Browsers.
const SENDER_ID_KEY = "relay.senderId";
const SENDER_NAME_KEY = "relay.senderName";

/**
 * Gibt die ID dieses Browser-Tabs zurück und legt beim ersten Mal eine an.
 *
 * Es gibt noch kein Login (Keycloak folgt). Bis dahin steht diese zufällige
 * ID für «dieselbe Person». sessionStorage gilt pro Tab: Zwei Fenster sind
 * zwei Personen, und ein Neuladen der Seite ändert die ID nicht.
 */
export function loadSenderId(): string {
    const storedId = sessionStorage.getItem(SENDER_ID_KEY);
    if (storedId !== null) {
        return storedId;
    }
    const newId = crypto.randomUUID();
    sessionStorage.setItem(SENDER_ID_KEY, newId);
    return newId;
}

/** Der Name, der zuletzt in diesem Tab eingegeben wurde. Leer, wenn noch keiner. */
export function loadSenderName(): string {
    const storedName = sessionStorage.getItem(SENDER_NAME_KEY);
    if (storedName === null) {
        return "";
    }
    return storedName;
}

/** Merkt sich den Namen, damit er nach dem Neuladen der Seite noch dasteht. */
export function saveSenderName(name: string): void {
    sessionStorage.setItem(SENDER_NAME_KEY, name);
}
