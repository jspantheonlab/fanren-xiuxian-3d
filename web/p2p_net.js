import { t } from "./i18n.js";

// Zero-Dependency WebRTC P2P Multiplayer Battle Engine for 《凡人修仙傳 · 黃楓血禁》
// Supports:
//   1. Instant 6-Char Room Code (?duel=XXXXXX / ?coop=XXXXXX) via CORS ntfy.sh + BroadcastChannel fast-path
//   2. 100% Zero-Server Offline/LAN Direct Compressed SDP Invite Codes (FR1:... / FR2:...)
//   3. Full-ICE non-trickle RTCPeerConnection + reliable RTCDataChannel (28 Hz state sync + 60 FPS interpolation)
//   4. Truthful PvP Hit / Vajra Shield / KO / Rematch & Co-op Shared Dungeon / Boss Damage Protocol

const ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
];

// Public browser-CORS-friendly MQTT-over-WSS brokers for zero-backend WebRTC SDP handshake
// (Only used for the initial 2-packet Offer/Answer exchange; closed immediately once P2P DataChannel opens!)
const MQTT_BROKERS = [
  "wss://broker.hivemq.com:8884/mqtt",
  "wss://broker.emqx.io:8084/mqtt",
];
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

// ---- Tiny Zero-Dependency MQTT 3.1.1 over WebSocket Codec (~50 lines) ----
function mqttStr(s) {
  const b = new TextEncoder().encode(s);
  const out = new Uint8Array(2 + b.length);
  out[0] = (b.length >> 8) & 0xff;
  out[1] = b.length & 0xff;
  out.set(b, 2);
  return out;
}

function mqttRemLen(n) {
  const out = [];
  do {
    let d = n & 0x7f;
    n >>= 7;
    if (n > 0) d |= 0x80;
    out.push(d);
  } while (n > 0);
  return out;
}

function mqttPacket(typeFlags, body) {
  const rl = mqttRemLen(body.length);
  const out = new Uint8Array(1 + rl.length + body.length);
  out[0] = typeFlags;
  out.set(rl, 1);
  out.set(body, 1 + rl.length);
  return out;
}

function mqttConnect(clientId) {
  const cid = mqttStr(clientId);
  const body = new Uint8Array(10 + cid.length);
  body.set([0, 4, 77, 81, 84, 84, 4, 2, 0, 30], 0); // "MQTT", v3.1.1, cleanSession, keepAlive=30s
  body.set(cid, 10);
  return mqttPacket(0x10, body);
}

function mqttSubscribe(pid, topicFilter) {
  const tf = mqttStr(topicFilter);
  const body = new Uint8Array(2 + tf.length + 1);
  body[0] = (pid >> 8) & 0xff;
  body[1] = pid & 0xff;
  body.set(tf, 2);
  body[2 + tf.length] = 0; // QoS 0
  return mqttPacket(0x82, body);
}

function mqttPublish(topic, text, retain = false) {
  const t = mqttStr(topic);
  const p = new TextEncoder().encode(text);
  const body = new Uint8Array(t.length + p.length);
  body.set(t, 0);
  body.set(p, t.length);
  return mqttPacket(retain ? 0x31 : 0x30, body);
}

function parseMqttPublishes(buf) {
  const msgs = [];
  let i = 0;
  while (i < buf.length) {
    const hdr = buf[i++];
    let mult = 1, rem = 0, byte = 0;
    do {
      if (i >= buf.length) return msgs;
      byte = buf[i++];
      rem += (byte & 0x7f) * mult;
      mult *= 128;
    } while ((byte & 0x80) !== 0);
    const end = i + rem;
    if (end > buf.length) break;
    if ((hdr & 0xf0) === 0x30) {
      const tLen = (buf[i] << 8) | buf[i + 1];
      const topic = new TextDecoder().decode(buf.subarray(i + 2, i + 2 + tLen));
      let pOff = i + 2 + tLen;
      if ((hdr & 0x06) !== 0) pOff += 2;
      if (pOff <= end) {
        const payload = new TextDecoder().decode(buf.subarray(pOff, end));
        msgs.push({ topic, payload });
      }
    }
    i = end;
  }
  return msgs;
}

export function generateRoomCode(len = 6) {
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < len; i++) out += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  return out;
}

export function normalizeRoomCode(raw) {
  return String(raw || "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10);
}

function randomId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

function toBase64Url(bytes) {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(str) {
  const pad = str.length % 4 ? "=".repeat(4 - (str.length % 4)) : "";
  const bin = atob(str.replace(/-/g, "+").replace(/_/g, "/") + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function encodeCompactToken(prefix, obj) {
  const raw = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream === "function") {
    try {
      const cs = new CompressionStream("deflate-raw");
      const w = cs.writable.getWriter();
      w.write(raw);
      w.close();
      const buf = await new Response(cs.readable).arrayBuffer();
      return `${prefix}Z:${toBase64Url(new Uint8Array(buf))}`;
    } catch {
      // Fallback to raw base64url
    }
  }
  return `${prefix}R:${toBase64Url(raw)}`;
}

async function decodeCompactToken(token) {
  const trimmed = String(token || "").trim();
  const colon = trimmed.indexOf(":");
  if (colon < 2) throw new Error(t("p2p.badToken"));
  const hdr = trimmed.slice(0, colon);
  const payload = trimmed.slice(colon + 1);
  const bytes = fromBase64Url(payload);
  if (hdr.endsWith("Z")) {
    if (typeof DecompressionStream !== "function") throw new Error(t("p2p.noDecomp"));
    const ds = new DecompressionStream("deflate-raw");
    const w = ds.writable.getWriter();
    w.write(bytes);
    w.close();
    const buf = await new Response(ds.readable).arrayBuffer();
    return JSON.parse(new TextDecoder().decode(buf));
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

function waitIceComplete(pc, timeoutMs = 2800) {
  return new Promise((resolve) => {
    if (pc.iceGatheringState === "complete") {
      resolve();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      pc.removeEventListener("icegatheringstatechange", onState);
      pc.removeEventListener("icecandidate", onCand);
      clearTimeout(timer);
      resolve();
    };
    const onState = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    const onCand = (ev) => {
      if (!ev.candidate) finish();
    };
    pc.addEventListener("icegatheringstatechange", onState);
    pc.addEventListener("icecandidate", onCand);
    const timer = setTimeout(finish, timeoutMs);
  });
}

function createEmptyRemote() {
  return {
    connected: 0,
    pvpMode: 1,
    alive: 1,
    zone: 0,
    x: 0, y: 0, z: 0,
    tx: 0, ty: 0, tz: 0,
    vx: 0, vz: 0,
    yaw: 0, tyaw: 0,
    hp: 600, maxHp: 600,
    qi: 320, maxQi: 320,
    realm: 5,
    flying: 0,
    meditating: 0,
    wingsActive: 1,
    shieldTimer: 0,
    arrayActive: 0,
    arrayX: 0, arrayY: 0, arrayZ: 0,
    attackCd: 0,
    hitFlash: 0,
    walkPhase: 0,
    twalkPhase: 0,
    moveSpeed: 0,
    hasSnapshot: false,
  };
}

export class P2PBattleNet {
  constructor(callbacks = {}) {
    this.cb = callbacks;
    this.myId = randomId();
    this.roomCode = "";
    this.roomNonce = "";
    this.role = "none"; // "host" | "guest" | "none"
    this.mode = "pvp"; // "pvp" | "coop"
    this.localName = t("p2p.defaultMe");
    this.peerName = t("p2p.defaultPeer");
    this.status = "idle"; // "idle" | "hosting" | "joining" | "connecting" | "connected" | "error"
    this.statusText = t("p2p.idle");
    this.rttMs = 0;

    this.pc = null;
    this.dc = null;
    this._mqttClients = [];
    this._bc = null;
    this._helloTimer = null;
    this._pingTimer = null;
    this._lastSendMs = 0;
    this._offerMsg = null;
    this._answerApplied = false;
    this._seenSignalIds = new Set();
    this._roundId = 0;
    this._lastAppliedRid = 0;

    this.remote = createEmptyRemote();
    this._remoteFloats = new Float32Array(25);
  }

  get isConnected() {
    return this.status === "connected" && this.dc && this.dc.readyState === "open";
  }

  get isHost() {
    return this.role === "host";
  }

  get isPvp() {
    return this.mode === "pvp";
  }

  _setStatus(status, text) {
    this.status = status;
    this.statusText = text;
    if (this.cb.onStatus) this.cb.onStatus(this.getSummary());
  }

  getSummary() {
    return {
      status: this.status,
      statusText: this.statusText,
      connected: this.isConnected,
      role: this.role,
      mode: this.mode,
      roomCode: this.roomCode,
      localName: this.localName,
      peerName: this.peerName,
      rttMs: this.rttMs,
      iceState: this.pc ? this.pc.iceConnectionState : "closed",
      dcState: this.dc ? this.dc.readyState : "closed",
    };
  }

  _closeSignaling() {
    for (const c of this._mqttClients) {
      try {
        if (this.isHost && this.roomCode && c.ready && c.ws.readyState === WebSocket.OPEN) {
          c.ws.send(mqttPublish(`${this._topicBase(this.roomCode)}/offer`, "", true));
        }
        c.ws.close();
      } catch {}
    }
    this._mqttClients = [];
    if (this._bc) {
      try { this._bc.close(); } catch {}
      this._bc = null;
    }
    if (this._helloTimer) {
      clearInterval(this._helloTimer);
      this._helloTimer = null;
    }
  }

  disconnect(silent = false) {
    this._closeSignaling();
    if (this._pingTimer) {
      clearInterval(this._pingTimer);
      this._pingTimer = null;
    }
    if (this.dc) {
      try { this.dc.close(); } catch {}
      this.dc = null;
    }
    if (this.pc) {
      try { this.pc.close(); } catch {}
      this.pc = null;
    }
    this.role = "none";
    this.roomCode = "";
    this.roomNonce = "";
    this._offerMsg = null;
    this._answerApplied = false;
    this._seenSignalIds.clear();
    this._roundId = 0;
    this._lastAppliedRid = 0;
    this.rttMs = 0;
    this.remote = createEmptyRemote();
    if (!silent) {
      this._setStatus("idle", t("p2p.disconnected"));
      if (this.cb.onDisconnect) this.cb.onDisconnect();
    }
  }

  _topicBase(code) {
    return `fanren3d/v1/${normalizeRoomCode(code)}`;
  }

  _publishSignal(code, subtopic, payload, retain = false) {
    if (this._bc) {
      try { this._bc.postMessage(payload); } catch {}
    }
    const topic = `${this._topicBase(code)}/${subtopic}`;
    const text = JSON.stringify(payload);
    for (const c of this._mqttClients) {
      if (c.ready && c.ws.readyState === WebSocket.OPEN) {
        try { c.ws.send(mqttPublish(topic, text, retain)); } catch {}
      } else if (!c.closed) {
        c.pendingPubs.push({ topic, text, retain });
      }
    }
  }

  _subscribeSignal(code, onMsg, onBrokerReady = null) {
    const base = this._topicBase(code);
    const dispatch = (msg) => {
      if (!msg || typeof msg !== "object") return;
      if (msg.senderId === this.myId) return;
      const sigKey = `${msg.type}:${msg.senderId}:${msg.roomNonce || ""}:${msg.targetId || ""}`;
      if (msg.type !== "hello" && this._seenSignalIds.has(sigKey)) return;
      if (msg.type !== "hello") this._seenSignalIds.add(sigKey);
      onMsg(msg);
    };

    if (typeof BroadcastChannel === "function") {
      try {
        this._bc = new BroadcastChannel(`fanren3d_v1_${normalizeRoomCode(code)}`);
        this._bc.onmessage = (ev) => dispatch(ev.data);
      } catch {}
    }

    // Connect redundant public MQTT-over-WSS relays in parallel (zero CORS issues, instant retained offers!)
    for (let bi = 0; bi < MQTT_BROKERS.length; bi++) {
      const url = MQTT_BROKERS[bi];
      const client = { ws: null, ready: false, closed: false, pendingPubs: [] };
      try {
        const ws = new WebSocket(url, "mqtt");
        ws.binaryType = "arraybuffer";
        client.ws = ws;
        this._mqttClients.push(client);
        const cid = `fr_${this.myId.slice(0, 10)}_${bi}_${Date.now().toString(36).slice(-4)}`;
        ws.onopen = () => {
          if (client.closed) return;
          try { ws.send(mqttConnect(cid)); } catch {}
        };
        ws.onmessage = (ev) => {
          if (client.closed || !(ev.data instanceof ArrayBuffer)) return;
          const u = new Uint8Array(ev.data);
          if ((u[0] & 0xf0) === 0x20 && !client.ready) {
            // CONNACK received! Subscribe to room wildcard & flush queued offer/answer/hello!
            client.ready = true;
            try { ws.send(mqttSubscribe(1, `${base}/#`)); } catch {}
            for (const pub of client.pendingPubs) {
              try { ws.send(mqttPublish(pub.topic, pub.text, pub.retain)); } catch {}
            }
            client.pendingPubs.length = 0;
            if (onBrokerReady) onBrokerReady(client);
            return;
          }
          for (const m of parseMqttPublishes(u)) {
            if (!m.payload) continue;
            try { dispatch(JSON.parse(m.payload)); } catch {}
          }
        };
        ws.onclose = () => { client.closed = true; client.ready = false; };
        ws.onerror = () => { client.closed = true; client.ready = false; };
      } catch {
        client.closed = true;
      }
    }
  }

  _createPeer() {
    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;
    pc.oniceconnectionstatechange = () => {
      if (!this.pc || this.pc !== pc) return;
      const st = pc.iceConnectionState;
      if (st === "disconnected" || st === "failed" || st === "closed") {
        if (this.status === "connected") {
          this.disconnect();
        }
      }
    };
    return pc;
  }

  _attachDataChannel(dc) {
    this.dc = dc;
    dc.onopen = () => {
      this._closeSignaling();
      this.remote.connected = 1;
      this.remote.pvpMode = this.mode === "pvp" ? 1 : 0;
      this.remote.alive = 1;
      this._setStatus("connected", this.mode === "pvp" ? t("p2p.connectedPvp", { peer: this.peerName }) : t("p2p.connectedCoop", { peer: this.peerName }));
      this._sendJson({ t: "hello", name: this.localName, mode: this.mode });
      this._startPingLoop();
      if (this.cb.onConnect) {
        this.cb.onConnect({
          isHost: this.isHost,
          mode: this.mode,
          peerName: this.peerName,
          roomCode: this.roomCode,
        });
      }
      if (this.isHost) {
        // Host authoritatively initiates the synchronized PvP Arena round or Co-op session!
        this.startRound(this.mode);
      }
    };
    dc.onclose = () => {
      if (this.status === "connected") this.disconnect();
    };
    dc.onerror = () => {
      if (this.status !== "connected") {
        this._setStatus("error", t("p2p.dcError"));
      }
    };
    dc.onmessage = (ev) => this._handleDataMessage(ev.data);
  }

  _startPingLoop() {
    if (this._pingTimer) clearInterval(this._pingTimer);
    const sendPing = () => {
      if (!this.isConnected) return;
      this._sendJson({ t: "ping", ts: performance.now() });
    };
    sendPing();
    this._pingTimer = setInterval(sendPing, 1200);
  }

  _sendJson(obj) {
    if (!this.dc || this.dc.readyState !== "open") return false;
    try {
      this.dc.send(JSON.stringify(obj));
      return true;
    } catch {
      return false;
    }
  }

  // ---- Mode 1: Instant 6-Char Room Code (Dual MQTT-over-WSS Relays + Same-Browser BroadcastChannel) ----
  async hostRoom(mode = "pvp", localName = t("p2p.defaultMe"), customCode = "") {
    this.disconnect(true);
    this.role = "host";
    this.mode = mode === "coop" ? "coop" : "pvp";
    const defMe = t("p2p.defaultMe");
    this.localName = (localName || defMe).trim().slice(0, 14) || defMe;
    this.roomCode = normalizeRoomCode(customCode) || generateRoomCode(6);
    this.roomNonce = randomId();
    this._answerApplied = false;
    this._setStatus("preparing", t("p2p.hostingPrep", { code: this.roomCode }));

    const pc = this._createPeer();
    const dc = pc.createDataChannel("fanren-p2p", { ordered: true });
    this._attachDataChannel(dc);

    // Open MQTT signaling sockets in parallel with ICE gathering for fastest startup!
    this._subscribeSignal(this.roomCode, async (msg) => {
      if (!this.pc || this.isConnected) return;
      if (msg.type === "hello") {
        // Guest joined (same-browser OR non-retained relay): immediately rebroadcast offer!
        if (this._offerMsg) this._publishSignal(this.roomCode, "offer", this._offerMsg, true);
        return;
      }
      if (msg.type === "answer" && !this._answerApplied && msg.roomNonce === this.roomNonce) {
        this._answerApplied = true;
        this.peerName = msg.name || t("p2p.defaultPeer");
        this._setStatus("connecting", t("p2p.peerAnswered", { peer: this.peerName }));
        try {
          await this.pc.setRemoteDescription({ type: "answer", sdp: msg.sdp });
        } catch (err) {
          this._answerApplied = false;
          this._setStatus("error", t("p2p.connFail", { err: err.message || err }));
        }
      }
    });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIceComplete(pc, 2600);

    const offerMsg = {
      type: "offer",
      senderId: this.myId,
      roomNonce: this.roomNonce,
      mode: this.mode,
      name: this.localName,
      sdp: pc.localDescription.sdp,
      ts: Date.now(),
    };
    this._offerMsg = offerMsg;
    this._publishSignal(this.roomCode, "offer", offerMsg, true);
    this._setStatus("hosting", t("p2p.hostingWait", { code: this.roomCode }));
    return this.roomCode;
  }

  async joinRoom(code, localName = t("p2p.defaultJoiner")) {
    const clean = normalizeRoomCode(code);
    if (clean.length < 4) throw new Error(t("p2p.invalidCode"));
    this.disconnect(true);
    this.role = "guest";
    this.roomCode = clean;
    const defJoin = t("p2p.defaultJoiner");
    this.localName = (localName || defJoin).trim().slice(0, 14) || defJoin;
    this._answerApplied = false;
    this._setStatus("joining", t("p2p.searching", { code: clean }));

    const acceptOffer = async (offerMsg) => {
      if (this._answerApplied || this.isConnected) return;
      this._answerApplied = true;
      this.mode = offerMsg.mode === "coop" ? "coop" : "pvp";
      this.peerName = offerMsg.name || t("p2p.defaultHost");
      this.roomNonce = offerMsg.roomNonce || "";
      this._setStatus("connecting", t("p2p.foundPeer", { peer: this.peerName }));

      const pc = this._createPeer();
      pc.ondatachannel = (ev) => this._attachDataChannel(ev.channel);

      try {
        await pc.setRemoteDescription({ type: "offer", sdp: offerMsg.sdp });
        const ans = await pc.createAnswer();
        await pc.setLocalDescription(ans);
        await waitIceComplete(pc, 2600);
        this._publishSignal(clean, "answer", {
          type: "answer",
          senderId: this.myId,
          targetId: offerMsg.senderId,
          roomNonce: this.roomNonce,
          name: this.localName,
          sdp: pc.localDescription.sdp,
          ts: Date.now(),
        }, false);
        this._setStatus("connecting", t("p2p.sentCreds"));
      } catch (err) {
        this._answerApplied = false;
        this._setStatus("error", t("p2p.joinFail", { err: err.message || err }));
      }
    };

    const sendHello = () => {
      if (!this._answerApplied && !this.isConnected && this.roomCode) {
        this._publishSignal(clean, "hello", { type: "hello", senderId: this.myId }, false);
      }
    };

    this._subscribeSignal(clean, (msg) => {
      if (msg.type === "offer" && msg.sdp && !this._answerApplied) {
        acceptOffer(msg);
      }
    }, () => sendHello());

    // Prompt host right away (same-browser + active brokers) & gently retry until offer arrives
    sendHello();
    this._helloTimer = setInterval(sendHello, 1500);
    return clean;
  }

  // ---- Mode 2: 100% Offline / Zero-Server Manual Compressed SDP Invite Codes ----
  async createOfflineOffer(mode = "pvp", localName = t("p2p.defaultMe")) {
    this.disconnect(true);
    this.role = "host";
    this.mode = mode === "coop" ? "coop" : "pvp";
    const defMe = t("p2p.defaultMe");
    this.localName = (localName || defMe).trim().slice(0, 14) || defMe;
    this.roomCode = "DIRECT";
    this._setStatus("hosting", t("p2p.offGenOffer"));

    const pc = this._createPeer();
    const dc = pc.createDataChannel("fanren-p2p", { ordered: true });
    this._attachDataChannel(dc);

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIceComplete(pc, 2600);

    const token = await encodeCompactToken("FR1", {
      m: this.mode,
      n: this.localName,
      s: pc.localDescription.sdp,
    });
    this._setStatus("hosting", t("p2p.offShareOffer"));
    return token;
  }

  async acceptOfflineOffer(offerToken, localName = t("p2p.defaultJoiner")) {
    const parsed = await decodeCompactToken(offerToken);
    if (!parsed || !parsed.s) throw new Error(t("p2p.offBadOffer"));
    this.disconnect(true);
    this.role = "guest";
    this.mode = parsed.m === "coop" ? "coop" : "pvp";
    const defJoin = t("p2p.defaultJoiner");
    this.localName = (localName || defJoin).trim().slice(0, 14) || defJoin;
    this.peerName = parsed.n || t("p2p.defaultHost");
    this.roomCode = "DIRECT";
    this._setStatus("connecting", t("p2p.offGenAns"));

    const pc = this._createPeer();
    pc.ondatachannel = (ev) => this._attachDataChannel(ev.channel);

    await pc.setRemoteDescription({ type: "offer", sdp: parsed.s });
    const ans = await pc.createAnswer();
    await pc.setLocalDescription(ans);
    await waitIceComplete(pc, 2600);

    const answerToken = await encodeCompactToken("FR2", {
      n: this.localName,
      s: pc.localDescription.sdp,
    });
    this._setStatus("connecting", t("p2p.offShareAns"));
    return answerToken;
  }

  async applyOfflineAnswer(answerToken) {
    if (!this.pc || this.role !== "host") throw new Error(t("p2p.offNeedOffer"));
    const parsed = await decodeCompactToken(answerToken);
    if (!parsed || !parsed.s) throw new Error(t("p2p.offBadAns"));
    this.peerName = parsed.n || t("p2p.defaultPeer");
    this._setStatus("connecting", t("p2p.offConnecting", { peer: this.peerName }));
    await this.pc.setRemoteDescription({ type: "answer", sdp: parsed.s });
  }

  // ---- Reliable Gameplay & Match Events ----
  startRound(mode = this.mode) {
    this.mode = mode === "coop" ? "coop" : "pvp";
    this._roundId += 1;
    this._lastAppliedRid = this._roundId;
    this.remote.pvpMode = this.mode === "pvp" ? 1 : 0;
    this.remote.alive = 1;
    this.remote.hasSnapshot = false;
    this._sendJson({ t: "round", mode: this.mode, rid: this._roundId });
    if (this.cb.onStartRound) this.cb.onStartRound(this.isHost, this.mode === "pvp");
  }

  sendPvpHit(dmg, fxKind, x, z) {
    if (!this.isConnected || dmg <= 0.01) return;
    this._sendJson({
      t: "hit",
      d: Math.round(dmg * 10) / 10,
      f: Math.round(fxKind),
      x: Math.round(x * 100) / 100,
      z: Math.round(z * 100) / 100,
    });
  }

  sendLocalKo() {
    if (!this.isConnected) return;
    this._sendJson({ t: "ko" });
  }

  sendCoopEnemyDmg(enemyIdx, dmg) {
    if (!this.isConnected || enemyIdx < 0 || dmg <= 0.01) return;
    this._sendJson({ t: "cdmg", i: enemyIdx, d: Math.round(dmg * 10) / 10 });
  }

  sendZoneSync(zone) {
    if (!this.isConnected || this.mode !== "coop") return;
    this._sendJson({ t: "zone", z: zone });
  }

  sendLocalState(snap, nowMs = performance.now()) {
    if (!this.isConnected) return;
    if (nowMs - this._lastSendMs < 35) return; // ~28 Hz compact state packets
    this._lastSendMs = nowMs;
    const r2 = (v) => Math.round(v * 100) / 100;
    const r1 = (v) => Math.round(v * 10) / 10;
    this._sendJson({
      t: "s",
      zn: snap.zone,
      al: snap.alive ? 1 : 0,
      x: r2(snap.x),
      y: r2(snap.y),
      z: r2(snap.z),
      vx: r1(snap.vx),
      vz: r1(snap.vz),
      yw: r2(snap.yaw),
      hp: r1(snap.hp),
      mh: r1(snap.maxHp),
      qi: r1(snap.qi),
      mq: r1(snap.maxQi),
      rl: snap.realm,
      fl: snap.flying ? 1 : 0,
      md: snap.meditating ? 1 : 0,
      wg: snap.wingsActive === false ? 0 : 1,
      sh: r1(snap.shieldTimer),
      ar: snap.arrayActive ? 1 : 0,
      ax: r1(snap.arrayX),
      ay: r1(snap.arrayY),
      az: r1(snap.arrayZ),
      ak: r2(snap.attackCd),
      hf: r2(snap.hitFlash),
      wp: r2(snap.walkPhase),
      ms: r2(snap.moveSpeed),
    });
  }

  _handleDataMessage(raw) {
    let msg;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }
    if (!msg || !msg.t) return;

    switch (msg.t) {
      case "s": {
        const rm = this.remote;
        rm.connected = 1;
        rm.pvpMode = this.mode === "pvp" ? 1 : 0;
        rm.zone = msg.zn ?? 0;
        rm.alive = msg.al ?? 1;
        if (!rm.hasSnapshot) {
          rm.x = rm.tx = msg.x ?? 0;
          rm.y = rm.ty = msg.y ?? 0;
          rm.z = rm.tz = msg.z ?? 0;
          rm.yaw = rm.tyaw = msg.yw ?? 0;
          rm.walkPhase = rm.twalkPhase = msg.wp ?? 0;
          rm.hasSnapshot = true;
        } else {
          rm.tx = msg.x ?? rm.tx;
          rm.ty = msg.y ?? rm.ty;
          rm.tz = msg.z ?? rm.tz;
          rm.tyaw = msg.yw ?? rm.tyaw;
          rm.twalkPhase = msg.wp ?? rm.twalkPhase;
        }
        rm.vx = msg.vx ?? 0;
        rm.vz = msg.vz ?? 0;
        rm.hp = msg.hp ?? rm.hp;
        rm.maxHp = msg.mh ?? rm.maxHp;
        rm.qi = msg.qi ?? rm.qi;
        rm.maxQi = msg.mq ?? rm.maxQi;
        rm.realm = msg.rl ?? rm.realm;
        rm.flying = msg.fl ?? 0;
        rm.meditating = msg.md ?? 0;
        rm.wingsActive = msg.wg ?? 1;
        rm.shieldTimer = msg.sh ?? 0;
        rm.arrayActive = msg.ar ?? 0;
        rm.arrayX = msg.ax ?? 0;
        rm.arrayY = msg.ay ?? 0;
        rm.arrayZ = msg.az ?? 0;
        rm.attackCd = msg.ak ?? 0;
        rm.hitFlash = msg.hf ?? 0;
        rm.moveSpeed = msg.ms ?? 0;
        break;
      }
      case "hello":
        if (msg.name) this.peerName = String(msg.name).slice(0, 14);
        if (msg.mode) this.mode = msg.mode === "coop" ? "coop" : "pvp";
        this._setStatus("connected", this.mode === "pvp" ? t("p2p.connectedPvp", { peer: this.peerName }) : t("p2p.connectedCoop", { peer: this.peerName }));
        if (this.isHost && this._roundId > 0) {
          this._sendJson({ t: "round", mode: this.mode, rid: this._roundId });
        }
        break;
      case "round":
        if (msg.rid && msg.rid === this._lastAppliedRid) break;
        if (msg.rid) {
          this._lastAppliedRid = msg.rid;
          this._roundId = Math.max(this._roundId, msg.rid);
        }
        this.mode = msg.mode === "coop" ? "coop" : "pvp";
        this.remote.pvpMode = this.mode === "pvp" ? 1 : 0;
        this.remote.alive = 1;
        this.remote.hasSnapshot = false;
        if (this.cb.onStartRound) this.cb.onStartRound(this.isHost, this.mode === "pvp");
        break;
      case "hit":
        if (this.cb.onPvpHit) this.cb.onPvpHit(msg.d || 0, msg.f || 0, msg.x || 0, msg.z || 0);
        break;
      case "ko":
        this.remote.alive = 0;
        this.remote.hp = 0;
        if (this.cb.onRemoteKo) this.cb.onRemoteKo();
        break;
      case "cdmg":
        if (this.cb.onCoopEnemyDmg) this.cb.onCoopEnemyDmg(msg.i ?? -1, msg.d || 0);
        break;
      case "zone":
        if (this.mode === "coop" && this.cb.onCoopZone) this.cb.onCoopZone(msg.z ?? 0);
        break;
      case "ping":
        this._sendJson({ t: "pong", ts: msg.ts });
        break;
      case "pong":
        if (typeof msg.ts === "number") {
          const rtt = Math.max(1, Math.round(performance.now() - msg.ts));
          this.rttMs = this.rttMs ? Math.round(this.rttMs * 0.65 + rtt * 0.35) : rtt;
          if (this.cb.onStatus) this.cb.onStatus(this.getSummary());
        }
        break;
    }
  }

  // Smooth 60 FPS client-side interpolation -> returns packed Float32Array(25) for Blood WASM!
  stepInterpolation(dt) {
    const rm = this.remote;
    if (!this.isConnected) {
      this._remoteFloats.fill(0);
      return this._remoteFloats;
    }
    const alpha = Math.min(1.0, dt * 16.0);
    // Snap cleanly on teleport (>10m jump), otherwise silky exponential smoothing
    const jumpSq = (rm.tx - rm.x) ** 2 + (rm.ty - rm.y) ** 2 + (rm.tz - rm.z) ** 2;
    if (jumpSq > 100.0) {
      rm.x = rm.tx;
      rm.y = rm.ty;
      rm.z = rm.tz;
      rm.yaw = rm.tyaw;
    } else {
      rm.x = lerp(rm.x, rm.tx, alpha);
      rm.y = lerp(rm.y, rm.ty, alpha);
      rm.z = lerp(rm.z, rm.tz, alpha);
      rm.yaw = lerpAngle(rm.yaw, rm.tyaw, alpha);
    }
    rm.walkPhase = lerp(rm.walkPhase, rm.twalkPhase, alpha);

    const f = this._remoteFloats;
    f[0] = 1;
    f[1] = this.mode === "pvp" ? 1 : 0;
    f[2] = rm.alive;
    f[3] = rm.zone;
    f[4] = rm.x;
    f[5] = rm.y;
    f[6] = rm.z;
    f[7] = rm.vx;
    f[8] = rm.vz;
    f[9] = rm.yaw;
    f[10] = rm.hp;
    f[11] = rm.maxHp;
    f[12] = rm.qi;
    f[13] = rm.maxQi;
    f[14] = rm.realm;
    f[15] = rm.flying;
    f[16] = rm.meditating;
    f[17] = rm.shieldTimer;
    f[18] = rm.arrayActive;
    f[19] = rm.arrayX;
    f[20] = rm.arrayY;
    f[21] = rm.arrayZ;
    f[22] = rm.attackCd;
    f[23] = rm.hitFlash;
    f[24] = rm.walkPhase;
    return f;
  }

  getRemoteVrmState() {
    const rm = this.remote;
    return {
      moveSpeed: rm.moveSpeed,
      walkPhase: rm.walkPhase,
      flying: rm.flying !== 0,
      meditating: rm.meditating !== 0,
      wingsActive: rm.wingsActive !== 0,
      casting: rm.attackCd,
      arrayActive: rm.arrayActive !== 0,
      hitFlash: rm.hitFlash,
    };
  }
}
