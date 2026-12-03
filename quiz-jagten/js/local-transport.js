'use strict';

(() => {
  const query = new URLSearchParams(location.search);
  const enabled = query.get('transport') === 'local'
    && (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) || query.get('dev') === '1')
    && typeof BroadcastChannel === 'function';
  const prefix = 'qj-local-presence:';

  class LocalChannel {
    constructor(name, options = {}) {
      this.name = name;
      this.key = String(options.config?.presence?.key || crypto.randomUUID());
      this.instance = crypto.randomUUID();
      this.listeners = [];
      this.presenceHeartbeat = null;
      this.peers = new Map();
      this.channel = new BroadcastChannel(`qj-local:${name}`);
      this.storageListener = event => {
        if (event.key?.startsWith(prefix + this.name + ':')) this.emit('presence', 'sync', {});
      };
      this.channel.onmessage = ({ data }) => {
        if (data?.kind === 'broadcast') this.emit('broadcast', data.event, { payload: data.payload });
        if (data?.kind === 'presence-sync-request' && this.presencePayload) this.publishPresence();
        if (data?.kind === 'presence-state' && data.instance !== this.instance) {
          this.peers.set(data.instance, data.payload);
          this.emit('presence', 'sync', {});
        }
        if (data?.kind === 'presence-leave' && data.instance !== this.instance) {
          this.peers.delete(data.instance);
          this.emit('presence', 'sync', {});
        }
      };
      addEventListener('storage', this.storageListener);
    }
    on(type, filter, callback) {
      this.listeners.push({ type, event: filter?.event, callback });
      return this;
    }
    emit(type, event, payload) {
      for (const listener of this.listeners) {
        if (listener.type === type && (!listener.event || listener.event === event)) listener.callback(payload);
      }
    }
    async subscribe(callback) {
      setTimeout(() => {
        if (this.closed) return;
        Promise.resolve(callback?.('SUBSCRIBED')).then(() => { if (!this.closed) this.emit('presence', 'sync', {}); });
        this.channel.postMessage({ kind: 'presence-sync-request' });
        this.presenceHeartbeat = setInterval(() => { if (this.presencePayload) void this.track(this.presencePayload); }, 10_000);
      }, 0);
      return this;
    }
    send(message) {
      if (!this.closed && message?.type === 'broadcast') this.channel.postMessage({ kind: 'broadcast', event: message.event, payload: message.payload });
      return Promise.resolve('ok');
    }
    async track(payload = {}) {
      this.presencePayload = payload;
      const state = { ...payload, _key: this.key, _instance: this.instance, onlineAt: Date.now() };
      this.peers.set(this.instance, state);
      try { localStorage.setItem(this.presenceStorageKey(), JSON.stringify(state)); } catch {}
      this.publishPresence(state);
      setTimeout(() => { if (!this.closed) this.emit('presence', 'sync', {}); }, 0);
      return 'ok';
    }
    publishPresence(payload = this.peers.get(this.instance)) {
      if (payload) this.channel.postMessage({ kind: 'presence-state', instance: this.instance, payload });
    }
    presenceStorageKey() { return `${prefix}${this.name}:${this.instance}`; }
    presenceState() {
      const state = {};
      try {
        for (const [instance, payload] of this.peers) {
          if (Date.now() - Number(payload.onlineAt || 0) > 30_000) { this.peers.delete(instance); continue; }
          const peerKey = payload._key || instance;
          (state[peerKey] ||= []).push(payload);
        }
        for (let index = 0; index < localStorage.length; index++) {
          const storageKey = localStorage.key(index);
          if (!storageKey?.startsWith(prefix + this.name + ':')) continue;
          const payload = JSON.parse(localStorage.getItem(storageKey) || 'null');
          if (!payload || Date.now() - Number(payload.onlineAt || 0) > 30_000) continue;
          if (payload._instance && this.peers.has(payload._instance)) continue;
          const peerKey = payload._key || (payload.role === 'host' || payload.role === 'display' ? payload.role : storageKey.slice((prefix + this.name + ':').length));
          (state[peerKey] ||= []).push(payload);
        }
      } catch {}
      return state;
    }
    async untrack() {
      this.peers.delete(this.instance);
      this.channel.postMessage({ kind: 'presence-leave', instance: this.instance });
      try { localStorage.removeItem(this.presenceStorageKey()); } catch {}
      setTimeout(() => { if (!this.closed) this.emit('presence', 'sync', {}); }, 0);
    }
    async unsubscribe() { this.close(); return 'ok'; }
    close() {
      if (this.closed) return;
      this.closed = true;
      clearInterval(this.presenceHeartbeat);
      void this.untrack();
      this.channel.close();
      removeEventListener('storage', this.storageListener);
    }
  }

  window.QJLocalTransport = {
    enabled,
    createClient: () => ({ channel: (name, options) => new LocalChannel(name, options), removeChannel: channel => channel?.close() }),
  };
})();
