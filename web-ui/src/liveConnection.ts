import type { ChatMessage } from "./messages";

/** Der Zustand der Verbindung, den die Oberfläche anzeigt. */
export type ConnectionStatus = "connecting" | "connected" | "reconnecting";

/** So lange wartet die Oberfläche, bevor sie selbst einen neuen Stream öffnet. */
export const RECONNECT_DELAY_MILLIS = 2000;

/**
 * Öffnet den Stream eines Raums und hält ihn offen, bis jemand ihn schliesst.
 *
 * Bricht die Verbindung ab, verbindet der Browser von selbst neu und schickt
 * die ID der letzten Nachricht im Header Last-Event-ID mit. Der Server liefert
 * dann genau die verpassten Nachrichten nach (S5).
 *
 * Antwortet der Server aber mit einem Fehler, gibt der Browser auf: 502,
 * solange der chat-service unten ist, oder 410, wenn er die ID nicht mehr
 * kennt. Dann öffnet diese Funktion nach einer Pause selbst einen neuen
 * Stream. Der beginnt ohne ID, also bei den Nachrichten von jetzt.
 *
 * @param roomId    der Raum, dessen Nachrichten kommen sollen
 * @param onMessage wird für jede Nachricht aufgerufen
 * @param onStatus  wird aufgerufen, wenn sich der Zustand der Verbindung ändert
 * @returns eine Funktion, die den Stream schliesst. Die Oberfläche ruft sie
 *          beim Raumwechsel auf, sonst kämen weiter Nachrichten des alten Raums (S4).
 */
export function openLiveConnection(
    roomId: string,
    onMessage: (message: ChatMessage) => void,
    onStatus: (status: ConnectionStatus) => void,
): () => void {
    let source: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined = undefined;

    /** Öffnet einen neuen Stream und legt fest, was bei jedem Ereignis passiert. */
    function connect(): void {
        const url = "/stream?roomId=" + roomId;
        const newSource = new EventSource(url);

        // Läuft, sobald der Server den Stream angenommen hat. Die Seite zeigt
        // dann «verbunden», und ChatRoom lädt nach dieser Meldung den Verlauf nach.
        newSource.onopen = () => {
            onStatus("connected");
        };

        // Läuft für jedes Event mit einem data-Feld. Kommentarzeilen wie
        // ":connected" und ":keep-alive" übergeht der Browser von selbst.
        newSource.onmessage = (event: MessageEvent<string>) => {
            const message: ChatMessage = JSON.parse(event.data);
            onMessage(message);
        };

        // Läuft bei jedem Abbruch der Verbindung und bei jeder Fehlerantwort
        // des Servers. Ohne diese Funktion bliebe ein toter Stream unbemerkt.
        newSource.onerror = () => {
            onStatus("reconnecting");
            // CONNECTING: Der Browser versucht es schon selbst wieder.
            // CLOSED: Der Browser hat aufgegeben, also sind wir dran.
            const browserGaveUp = newSource.readyState === EventSource.CLOSED;
            if (browserGaveUp) {
                reconnectTimer = setTimeout(connect, RECONNECT_DELAY_MILLIS);
            }
        };

        source = newSource;
    }

    /** Schliesst den Stream und bricht eine geplante Neuverbindung ab. */
    function close(): void {
        clearTimeout(reconnectTimer);
        if (source !== null) {
            source.close();
        }
    }

    onStatus("connecting");
    connect();
    return close;
}
