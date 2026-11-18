// Réseau pair-à-pair via PeerJS (WebRTC). L'hôte fait autorité ; les amis rejoignent avec un code.
// Le serveur public de PeerJS ne sert qu'à la mise en relation : les données de jeu passent en direct.
const PREFIX = 'axiom-tac-v1-';
// Un pair silencieux plus longtemps que ce délai est considéré comme parti
// (WebRTC peut mettre très longtemps à signaler une fermeture d'onglet).
const TIMEOUT_MS = 8000;
const KEEPALIVE_MS = 2000;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function newCode() {
  let s = '';
  for (let i = 0; i < 5; i++) s += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return s;
}

function PeerCtor() {
  const P = window.Peer || (window.peerjs && window.peerjs.Peer);
  if (!P) throw new Error('Le module réseau n\'a pas pu être chargé.');
  return P;
}

// Options PeerJS. Un serveur de signalisation alternatif peut être fourni via
// window.__axiomPeerServer = { host, port, path, secure } (tests locaux, auto-hébergement).
function peerOptions() {
  return {
    debug: 0,
    config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }] },
    ...(window.__axiomPeerServer || {}),
  };
}

const ERRORS = {
  'peer-unavailable': 'Salon introuvable. Vérifie le code (il change à chaque création de salon).',
  network: 'Impossible de joindre le service de connexion. Vérifie ta connexion Internet.',
  'server-error': 'Le service de connexion ne répond pas. Réessaie dans un instant.',
  'browser-incompatible': 'Ton navigateur ne gère pas WebRTC. Essaie Chrome, Edge ou Firefox récents.',
  disconnected: 'Connexion au service perdue.',
};
export const netError = (err) => ERRORS[err?.type] || (err?.message ? `Erreur réseau : ${err.message}` : 'Erreur réseau inconnue.');

export class NetHost {
  constructor(handlers) {
    this.h = handlers;            // { onJoin(conn), onMessage(conn, msg), onLeave(conn), onError(err) }
    this.conns = new Map();
    this.lastSeen = new Map();
    this.code = null;
    this.peer = null;
    this.watch = setInterval(() => {
      const now = Date.now();
      for (const [id, c] of this.conns) if (now - (this.lastSeen.get(id) || now) > TIMEOUT_MS) { c.close(); this._gone(c); }
      this.broadcast({ t: 'ka' });
    }, KEEPALIVE_MS);
  }

  start(attempt = 0) {
    return new Promise((resolve, reject) => {
      const Peer = PeerCtor();
      const code = newCode();
      const peer = new Peer(PREFIX + code, peerOptions());
      let opened = false;
      peer.on('open', () => { opened = true; this.peer = peer; this.code = code; resolve(code); });
      peer.on('connection', (conn) => this._accept(conn));
      peer.on('error', (err) => {
        if (!opened && err.type === 'unavailable-id' && attempt < 4) { peer.destroy(); this.start(attempt + 1).then(resolve, reject); return; }
        if (!opened) { reject(err); return; }
        this.h.onError && this.h.onError(err);
      });
      peer.on('disconnected', () => { if (!peer.destroyed) peer.reconnect(); });
    });
  }

  _accept(conn) {
    conn.on('open', () => {
      this.conns.set(conn.peer, conn);
      this.lastSeen.set(conn.peer, Date.now());
      this.h.onJoin && this.h.onJoin(conn);
    });
    conn.on('data', (msg) => {
      this.lastSeen.set(conn.peer, Date.now());
      if (msg && typeof msg === 'object' && msg.t !== 'ka') this.h.onMessage && this.h.onMessage(conn, msg);
    });
    conn.on('close', () => this._gone(conn));
    conn.on('error', () => this._gone(conn));
  }

  _gone(conn) {
    if (this.conns.get(conn.peer) !== conn) return;
    this.conns.delete(conn.peer);
    this.lastSeen.delete(conn.peer);
    this.h.onLeave && this.h.onLeave(conn);
  }

  send(peerId, msg) { const c = this.conns.get(peerId); if (c && c.open) c.send(msg); }
  broadcast(msg, except) { for (const [id, c] of this.conns) if (id !== except && c.open) c.send(msg); }
  kick(peerId) { const c = this.conns.get(peerId); if (c) c.close(); }
  close() {
    clearInterval(this.watch);
    for (const c of this.conns.values()) c.close();
    this.conns.clear();
    if (this.peer) this.peer.destroy();
    this.peer = null;
  }
}

export class NetClient {
  constructor(handlers) {
    this.h = handlers;            // { onMessage(msg), onClose(), onError(err) }
    this.peer = null;
    this.conn = null;
  }

  connect(code) {
    return new Promise((resolve, reject) => {
      const Peer = PeerCtor();
      const peer = new Peer(undefined, peerOptions());
      this.peer = peer;
      let done = false;
      const timer = setTimeout(() => { if (!done) { done = true; reject({ type: 'timeout', message: 'L\'hôte ne répond pas (délai dépassé). Il est peut-être derrière un pare-feu strict.' }); } }, 15000);
      peer.on('open', () => {
        const conn = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: true, serialization: 'json' });
        this.conn = conn;
        conn.on('open', () => {
          if (done) return;
          done = true; clearTimeout(timer);
          this.lastRecv = Date.now();
          this.watch = setInterval(() => {
            this.send({ t: 'ka' });
            if (Date.now() - this.lastRecv > TIMEOUT_MS) this._closed();
          }, KEEPALIVE_MS);
          resolve();
        });
        conn.on('data', (msg) => {
          this.lastRecv = Date.now();
          if (msg && typeof msg === 'object' && msg.t !== 'ka') this.h.onMessage && this.h.onMessage(msg);
        });
        conn.on('close', () => this._closed());
        conn.on('error', (e) => this.h.onError && this.h.onError(e));
      });
      peer.on('error', (err) => {
        if (!done) { done = true; clearTimeout(timer); reject(err); return; }
        this.h.onError && this.h.onError(err);
      });
    });
  }

  _closed() {
    if (this.closedOnce) return;
    this.closedOnce = true;
    clearInterval(this.watch);
    this.h.onClose && this.h.onClose();
  }

  send(msg) { if (this.conn && this.conn.open) this.conn.send(msg); }
  close() {
    this.closedOnce = true;
    clearInterval(this.watch);
    if (this.conn) this.conn.close();
    if (this.peer) this.peer.destroy();
    this.conn = null; this.peer = null;
  }
}
