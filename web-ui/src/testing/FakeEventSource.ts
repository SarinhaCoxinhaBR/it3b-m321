/**
 * Eine Attrappe für EventSource. Die Testumgebung jsdom kennt EventSource
 * nicht, und ein Test soll ohnehin keinen echten Server brauchen.
 *
 * Die Attrappe merkt sich jede Verbindung, die geöffnet wurde. Mit den
 * simulate-Methoden spielt ein Test den Server und den Browser.
 */
export class FakeEventSource {
    static readonly CONNECTING = 0;
    static readonly OPEN = 1;
    static readonly CLOSED = 2;

    /** Alle Verbindungen, die seit dem letzten reset geöffnet wurden. */
    static instances: FakeEventSource[] = [];

    readonly url: string;
    readyState: number = FakeEventSource.CONNECTING;
    onopen: (() => void) | null = null;
    onmessage: ((event: { data: string }) => void) | null = null;
    onerror: (() => void) | null = null;

    /** Wie der echte Konstruktor: Die Verbindung beginnt sofort. */
    constructor(url: string) {
        this.url = url;
        FakeEventSource.instances.push(this);
    }

    /** Vergisst alle Verbindungen. Jeder Test beginnt damit bei null. */
    static reset(): void {
        FakeEventSource.instances = [];
    }

    /** Wie das echte close: Danach kommt nichts mehr. */
    close(): void {
        this.readyState = FakeEventSource.CLOSED;
    }

    /** Der Server hat mit 200 geantwortet. */
    simulateOpen(): void {
        this.readyState = FakeEventSource.OPEN;
        if (this.onopen !== null) {
            this.onopen();
        }
    }

    /** Der Server schickt ein Event mit diesem Text im Feld data. */
    simulateMessage(data: string): void {
        if (this.onmessage !== null) {
            this.onmessage({ data: data });
        }
    }

    /**
     * Die Verbindung ist abgebrochen. readyStateAfter sagt, was der Browser
     * danach tut: CONNECTING = er versucht es selbst wieder, CLOSED = er gibt auf.
     */
    simulateError(readyStateAfter: number): void {
        this.readyState = readyStateAfter;
        if (this.onerror !== null) {
            this.onerror();
        }
    }
}
