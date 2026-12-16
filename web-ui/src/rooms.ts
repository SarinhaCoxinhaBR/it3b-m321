/** Ein Raum: der Name für Menschen, die ID für den Server. */
export type Room = {
    id: string;
    name: string;
};

/**
 * Die Räume der App.
 *
 * Der chat-service kennt einen Raum nur als UUID und legt Räume nicht an: Wer
 * dieselbe UUID schickt, ist im selben Raum. Deshalb stehen die UUIDs fest
 * hier. Die erste ist dieselbe wie in scripts/scenarios.sh, so erscheinen die
 * Nachrichten des Skripts im Raum «Allgemein».
 */
export const ROOMS: Room[] = [
    { id: "3f2b1c4e-0000-0000-0000-000000000001", name: "Allgemein" },
    { id: "3f2b1c4e-0000-0000-0000-000000000002", name: "Technik" },
    { id: "3f2b1c4e-0000-0000-0000-000000000003", name: "Pause" },
];
