'use strict';

(() => {
  const HEARTBEAT_MS = 5000;
  const OFFLINE_AFTER_MS = 15000;

  function startHeartbeat(channel, playerId) {
    const send = () => channel.send({
      type: 'broadcast',
      event: 'heartbeat',
      payload: { id: playerId, sentAt: Date.now() },
    }).catch(() => { /* The next heartbeat retries after transient disconnects. */ });
    send();
    const timer = setInterval(send, HEARTBEAT_MS);
    return () => clearInterval(timer);
  }

  function isOffline(lastSeen, now = Date.now()) {
    return !Number.isFinite(lastSeen) || now - lastSeen >= OFFLINE_AFTER_MS;
  }

  window.QJLivePresence = Object.freeze({ startHeartbeat, isOffline, HEARTBEAT_MS, OFFLINE_AFTER_MS });
})();
