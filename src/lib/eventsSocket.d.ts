import type { Socket } from 'socket.io-client';

export declare const getEventsSocket: (token: string | null) => Promise<Socket | { connected: false; on: () => void; off: () => void; emit: () => void; disconnect: () => void; } | null>;
export declare const disconnectEventsSocket: () => void;
export default getEventsSocket;
