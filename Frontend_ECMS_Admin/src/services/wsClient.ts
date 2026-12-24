// src/services/wsClient.ts
import { Client } from '@stomp/stompjs';
import type { StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';

type MsgCallback = (data: any) => void;
type StatusListener = (connected: boolean) => void;

interface SubEntry {
  id: number;
  destination: string;
  callback: MsgCallback;
  subscription: StompSubscription | null;
}

let client: Client | null = null;
let activating = false;
let connected = false;
let nextSubId = 1;

const statusListeners = new Set<StatusListener>();
/** Giữ toàn bộ subscription đang active để resubscribe sau reconnect */
const subs = new Map<number, SubEntry>();

const notifyStatus = (next: boolean) => {
  if (connected === next) return;
  connected = next;
  statusListeners.forEach((fn) => {
    try {
      fn(next);
    } catch (e) {
      console.warn('[WS] status listener error', e);
    }
  });
};

const detach = (entry: SubEntry) => {
  if (entry.subscription) {
    try {
      entry.subscription.unsubscribe();
    } catch {
      /* ignore */
    }
    entry.subscription = null;
  }
};

const attach = (entry: SubEntry) => {
  if (!client || !client.connected) return;
  detach(entry);
  try {
    entry.subscription = client.subscribe(entry.destination, (msg) => {
      let payload: any = msg.body;
      try {
        payload = JSON.parse(msg.body);
      } catch {
        /* keep raw */
      }
      try {
        entry.callback(payload);
      } catch (e) {
        console.warn('[WS] handler error', e);
      }
    });
  } catch (e) {
    console.warn('[WS] subscribe error', entry.destination, e);
    entry.subscription = null;
  }
};

export const connectWs = () => {
  if (client || activating) return;
  activating = true;

  client = new Client({
    webSocketFactory: () => {
      const sock = new SockJS('/ws', null, {
        transports: ['websocket', 'xhr-streaming', 'xhr-polling'],
      });
      sock.onopen = () => {
        console.log('[WS] Active transport:', (sock as any).transport);
      };
      return sock;
    },
    reconnectDelay: 2000,
    heartbeatIncoming: 10000,
    heartbeatOutgoing: 10000,

    onConnect: () => {
      activating = false;
      console.log('[WS] Connected');
      notifyStatus(true);
      // Re-attach TẤT CẢ subscription đang được giữ
      subs.forEach(attach);
    },

    onDisconnect: () => {
      activating = false;
      console.log('[WS] Disconnected');
      notifyStatus(false);
      subs.forEach((e) => {
        e.subscription = null;
      });
    },

    onWebSocketClose: () => {
      activating = false;
      notifyStatus(false);
    },

    onStompError: (frame) => {
      activating = false;
      console.warn('[WS] STOMP error:', frame.headers['message']);
      notifyStatus(false);
    },

    onWebSocketError: (evt) => {
      console.warn('[WS] WebSocket error', evt);
    },
  });

  client.activate();
};

export const disconnectWs = () => {
  subs.forEach(detach);
  subs.clear();
  if (client) {
    try {
      client.deactivate();
    } catch {
      /* ignore */
    }
    client = null;
  }
  activating = false;
  notifyStatus(false);
};

export const subscribeWs = (
  destination: string,
  callback: MsgCallback,
): (() => void) => {
  const entry: SubEntry = {
    id: nextSubId++,
    destination,
    callback,
    subscription: null,
  };
  subs.set(entry.id, entry);
  attach(entry);

  return () => {
    const found = subs.get(entry.id);
    if (found) {
      detach(found);
      subs.delete(entry.id);
    }
  };
};

export const publishWs = (destination: string, body: unknown): boolean => {
  if (!client || !client.connected) return false;
  try {
    client.publish({
      destination,
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return true;
  } catch (e) {
    console.warn('[WS] publish error', destination, e);
    return false;
  }
};

export const onWsStatusChange = (listener: StatusListener): (() => void) => {
  statusListeners.add(listener);
  try {
    listener(connected);
  } catch (e) {
    console.warn('[WS] listener error', e);
  }
  return () => {
    statusListeners.delete(listener);
  };
};

export const getWsStatus = () => connected;