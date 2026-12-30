window.OnTin = window.OnTin || {};

/*
 * Cấu hình theo dõi số người đang xem (realtime) & tổng lượt xem trang.
 * - Mặc định chạy ngay không cần đăng ký:
 *   1) Đếm người đang xem trực tuyến qua MQTT 3.1.1 over WSS (broker công khai EMQX / HiveMQ)
 *      kèm đồng bộ tab cục bộ (BroadcastChannel).
 *   2) Đếm tổng lượt truy cập qua Abacus (https://abacus.jasoncameron.dev).
 * - Tùy chọn nâng cấp Firebase Realtime Database:
 *   Điền URL database của bạn vào firebaseDatabaseUrl
 *   (vd: 'https://ten-project-default-rtdb.asia-southeast1.firebasedatabase.app')
 *   thì module sẽ tự chuyển sang dùng Firebase RTDB thay cho MQTT.
 */
window.OnTin.PRESENCE_CONFIG = {
  firebaseDatabaseUrl: '',
  mqttBrokers: [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt'
  ],
  topicPrefix: 'khack54321/amt-project/ontin12/v1/presence/',
  visitCounterNamespace: 'khack54321-amt-project-ontin12',
  visitCounterKey: 'visits',
  heartbeatMs: 35000,
  ttlMs: 110000
};

(function () {
  var cfg = window.OnTin.PRESENCE_CONFIG;
  var encoder = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  var decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null;

  var VISIT_SESSION_KEY = 'ontin12_visit_counted_v1';
  var VISIT_CACHE_KEY = 'ontin12_total_visits_cache_v1';
  var TAB_CHANNEL_NAME = 'ontin12-presence';

  function randomId() {
    var out = 'ot12_';
    var chars = '0123456789abcdefghijklmnopqrstuvwxyz';
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      var arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      for (var i = 0; i < arr.length; i++) out += chars[arr[i] % chars.length];
    } else {
      for (var j = 0; j < 12; j++) out += chars[Math.floor(Math.random() * chars.length)];
    }
    return out;
  }

  function encodeUtf8(str) {
    if (encoder) return encoder.encode(str);
    var utf8 = unescape(encodeURIComponent(str));
    var out = new Uint8Array(utf8.length);
    for (var i = 0; i < utf8.length; i++) out[i] = utf8.charCodeAt(i);
    return out;
  }

  function decodeUtf8(bytes) {
    if (decoder) return decoder.decode(bytes);
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    try {
      return decodeURIComponent(escape(s));
    } catch (_e) {
      return s;
    }
  }

  function encodeMqttString(str) {
    var data = encodeUtf8(str);
    var out = new Uint8Array(2 + data.length);
    out[0] = (data.length >> 8) & 0xff;
    out[1] = data.length & 0xff;
    out.set(data, 2);
    return out;
  }

  function encodeRemainingLength(len) {
    var bytes = [];
    var x = len;
    do {
      var digit = x % 128;
      x = Math.floor(x / 128);
      if (x > 0) digit = digit | 0x80;
      bytes.push(digit);
    } while (x > 0);
    return new Uint8Array(bytes);
  }

  function decodeRemainingLength(buf, offset) {
    var multiplier = 1;
    var value = 0;
    var pos = offset;
    while (pos < buf.length) {
      var digit = buf[pos++];
      value += (digit & 127) * multiplier;
      if ((digit & 128) === 0) {
        return { value: value, nextOffset: pos };
      }
      multiplier *= 128;
      if (multiplier > 128 * 128 * 128) return null;
    }
    return null;
  }

  function concatBytes(parts) {
    var total = 0;
    for (var i = 0; i < parts.length; i++) total += parts[i].length;
    var out = new Uint8Array(total);
    var offset = 0;
    for (var j = 0; j < parts.length; j++) {
      out.set(parts[j], offset);
      offset += parts[j].length;
    }
    return out;
  }

  function buildPacket(fixedHeaderByte, variableAndPayload) {
    var rem = encodeRemainingLength(variableAndPayload.length);
    return concatBytes([new Uint8Array([fixedHeaderByte]), rem, variableAndPayload]);
  }

  function buildConnectPacket(clientId, willTopic, keepAliveSec) {
    var proto = encodeMqttString('MQTT');
    var protoLevel = new Uint8Array([4]); // MQTT 3.1.1
    // Clean Session (0x02) | Will Flag (0x04) | Will Retain (0x20)
    var flags = 0x02 | 0x04 | 0x20;
    var ka = new Uint8Array([(keepAliveSec >> 8) & 0xff, keepAliveSec & 0xff]);
    var body = concatBytes([
      proto,
      protoLevel,
      new Uint8Array([flags]),
      ka,
      encodeMqttString(clientId),
      encodeMqttString(willTopic),
      encodeMqttString('') // empty retained payload removes presence on disconnect
    ]);
    return buildPacket(0x10, body);
  }

  function buildSubscribePacket(packetId, topicFilter) {
    var body = concatBytes([
      new Uint8Array([(packetId >> 8) & 0xff, packetId & 0xff]),
      encodeMqttString(topicFilter),
      new Uint8Array([0]) // QoS 0
    ]);
    return buildPacket(0x82, body);
  }

  function buildPublishPacket(topic, payloadStr, retain) {
    var fixed = retain ? 0x31 : 0x30; // PUBLISH, QoS 0, optional RETAIN
    var body = concatBytes([encodeMqttString(topic), encodeUtf8(payloadStr)]);
    return buildPacket(fixed, body);
  }

  function parseMqttFrames(chunk, onPacket) {
    var pos = 0;
    while (pos < chunk.length) {
      var header = chunk[pos];
      var remInfo = decodeRemainingLength(chunk, pos + 1);
      if (!remInfo) break;
      var packetEnd = remInfo.nextOffset + remInfo.value;
      if (packetEnd > chunk.length) break;
      onPacket(header, chunk.subarray(remInfo.nextOffset, packetEnd));
      pos = packetEnd;
    }
  }

  function parsePublishBody(header, body) {
    if (body.length < 2) return null;
    var topicLen = (body[0] << 8) | body[1];
    var idx = 2 + topicLen;
    if (idx > body.length) return null;
    var topic = decodeUtf8(body.subarray(2, idx));
    var qos = (header >> 1) & 0x03;
    if (qos > 0) idx += 2;
    if (idx > body.length) return null;
    var payload = decodeUtf8(body.subarray(idx));
    return { topic: topic, payload: payload, qos: qos, retain: (header & 1) === 1 };
  }

  // Expose codec helpers for automated protocol verification
  var MqttCodec = {
    encodeRemainingLength: encodeRemainingLength,
    decodeRemainingLength: decodeRemainingLength,
    buildConnectPacket: buildConnectPacket,
    buildSubscribePacket: buildSubscribePacket,
    buildPublishPacket: buildPublishPacket,
    parseMqttFrames: parseMqttFrames,
    parsePublishBody: parsePublishBody
  };

  var clientId = randomId();
  var selfTopic = cfg.topicPrefix + clientId;
  var remotePeers = Object.create(null); // peerId -> lastSeenMs
  var localTabs = Object.create(null); // peerId -> lastSeenMs
  var state = {
    online: 1,
    totalVisits: loadCachedVisits(),
    status: 'connecting', // 'live' | 'connecting' | 'local' | 'offline'
    mode: cfg.firebaseDatabaseUrl ? 'firebase' : 'mqtt'
  };

  var listeners = [];
  var ws = null;
  var brokerIdx = 0;
  var reconnectDelay = 3000;
  var reconnectTimer = null;
  var heartbeatTimer = null;
  var pingTimer = null;
  var pruneTimer = null;
  var firebaseTimer = null;
  var bc = null;
  var started = false;
  var closing = false;
  var packetSeq = 1;

  function loadCachedVisits() {
    try {
      var raw = localStorage.getItem(VISIT_CACHE_KEY);
      var n = raw ? parseInt(raw, 10) : NaN;
      return Number.isFinite(n) && n >= 0 ? n : null;
    } catch (_e) {
      return null;
    }
  }

  function saveCachedVisits(val) {
    try {
      localStorage.setItem(VISIT_CACHE_KEY, String(val));
    } catch (_e) {
    }
  }

  function notify() {
    var snap = {
      online: state.online,
      totalVisits: state.totalVisits,
      status: state.status,
      mode: state.mode
    };
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](snap);
      } catch (_e) {
      }
    }
  }

  function recomputeOnline() {
    var now = Date.now();
    var seen = Object.create(null);
    seen[clientId] = true;
    var count = 1;
    var k;
    for (k in remotePeers) {
      if (now - remotePeers[k] <= cfg.ttlMs) {
        if (!seen[k]) {
          seen[k] = true;
          count++;
        }
      } else {
        delete remotePeers[k];
      }
    }
    for (k in localTabs) {
      if (now - localTabs[k] <= cfg.ttlMs) {
        if (!seen[k]) {
          seen[k] = true;
          count++;
        }
      } else {
        delete localTabs[k];
      }
    }
    state.online = Math.max(1, count);
    notify();
  }

  function setupBroadcastChannel() {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      bc = new BroadcastChannel(TAB_CHANNEL_NAME);
      bc.onmessage = function (ev) {
        var msg = ev && ev.data;
        if (!msg || typeof msg !== 'object' || !msg.id || msg.id === clientId) return;
        if (msg.type === 'bye') {
          delete localTabs[msg.id];
        } else {
          localTabs[msg.id] = Date.now();
          if (msg.type === 'hello') {
            try {
              bc.postMessage({ type: 'here', id: clientId, t: Date.now() });
            } catch (_e) {
            }
          }
        }
        recomputeOnline();
      };
      bc.postMessage({ type: 'hello', id: clientId, t: Date.now() });
    } catch (_e) {
      bc = null;
    }
  }

  function broadcastBye() {
    if (!bc) return;
    try {
      bc.postMessage({ type: 'bye', id: clientId });
    } catch (_e) {
    }
  }

  function broadcastPing() {
    if (!bc) return;
    try {
      bc.postMessage({ type: 'here', id: clientId, t: Date.now() });
    } catch (_e) {
    }
  }

  function clearMqttTimers() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (pingTimer) {
      clearInterval(pingTimer);
      pingTimer = null;
    }
  }

  function scheduleReconnect() {
    if (closing || reconnectTimer) return;
    brokerIdx = (brokerIdx + 1) % cfg.mqttBrokers.length;
    var wait = reconnectDelay;
    reconnectDelay = Math.min(30000, reconnectDelay * 2);
    reconnectTimer = setTimeout(function () {
      reconnectTimer = null;
      if (!closing) connectMqtt();
    }, wait);
  }

  function sendRaw(bytes) {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    try {
      ws.send(bytes);
      return true;
    } catch (_e) {
      return false;
    }
  }

  function publishSelfPresence() {
    var payload = JSON.stringify({ t: Date.now() });
    sendRaw(buildPublishPacket(selfTopic, payload, true));
  }

  function connectMqtt() {
    if (typeof WebSocket === 'undefined' || !cfg.mqttBrokers.length) {
      state.status = bc ? 'local' : 'offline';
      notify();
      return;
    }
    var url = cfg.mqttBrokers[brokerIdx];
    state.status = state.status === 'live' ? 'live' : 'connecting';
    notify();

    var sock;
    try {
      sock = new WebSocket(url, 'mqtt');
    } catch (_e) {
      state.status = navigator.onLine === false ? 'offline' : 'local';
      notify();
      scheduleReconnect();
      return;
    }
    ws = sock;
    sock.binaryType = 'arraybuffer';

    var opened = false;
    sock.onopen = function () {
      opened = true;
      sendRaw(buildConnectPacket(clientId, selfTopic, 60));
    };

    sock.onmessage = function (ev) {
      if (!(ev.data instanceof ArrayBuffer)) return;
      var chunk = new Uint8Array(ev.data);
      parseMqttFrames(chunk, function (header, body) {
        var type = (header >> 4) & 0x0f;
        if (type === 2) {
          // CONNACK
          if (body.length >= 2 && body[1] === 0) {
            reconnectDelay = 3000;
            state.status = 'live';
            sendRaw(buildSubscribePacket(packetSeq++, cfg.topicPrefix + '+'));
            publishSelfPresence();
            clearMqttTimers();
            heartbeatTimer = setInterval(function () {
              if (!closing) {
                publishSelfPresence();
                broadcastPing();
              }
            }, cfg.heartbeatMs);
            pingTimer = setInterval(function () {
              if (!closing) sendRaw(new Uint8Array([0xc0, 0x00]));
            }, 45000);
            recomputeOnline();
          } else {
            try { sock.close(); } catch (_e) {}
          }
        } else if (type === 3) {
          // PUBLISH
          var pub = parsePublishBody(header, body);
          if (!pub || pub.topic.indexOf(cfg.topicPrefix) !== 0) return;
          var peerId = pub.topic.slice(cfg.topicPrefix.length);
          if (!peerId || peerId.indexOf('/') !== -1) return;
          if (!pub.payload) {
            delete remotePeers[peerId];
            recomputeOnline();
            return;
          }
          try {
            var data = JSON.parse(pub.payload);
            var t = data && typeof data.t === 'number' ? data.t : 0;
            var now = Date.now();
            // Chấp nhận gói tin còn hạn, chịu sai số đồng hồ ±3 phút
            if (t > 0 && now - t <= cfg.ttlMs && t - now <= 180000) {
              remotePeers[peerId] = now;
              recomputeOnline();
            } else {
              delete remotePeers[peerId];
              recomputeOnline();
            }
          } catch (_e) {
          }
        }
      });
    };

    sock.onerror = function () {
      if (!opened && state.status !== 'live') {
        state.status = navigator.onLine === false ? 'offline' : 'local';
        notify();
      }
    };

    sock.onclose = function () {
      clearMqttTimers();
      if (ws === sock) ws = null;
      if (!closing) {
        if (state.status === 'live') {
          state.status = navigator.onLine === false ? 'offline' : 'connecting';
          notify();
        }
        scheduleReconnect();
      }
    };
  }

  function disconnectMqttClean() {
    closing = true;
    clearMqttTimers();
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(buildPublishPacket(selfTopic, '', true));
        ws.send(new Uint8Array([0xe0, 0x00])); // DISCONNECT
        ws.close();
      } catch (_e) {
      }
    }
  }

  // --- Optional Firebase Realtime Database REST mode ---
  function startFirebaseMode() {
    var base = String(cfg.firebaseDatabaseUrl || '').replace(/\/+$/, '');
    var presenceUrl = base + '/presence/' + encodeURIComponent(clientId) + '.json';
    var listUrl = base + '/presence.json';

    function pushSelf() {
      if (closing) return;
      fetch(presenceUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ t: Date.now() })
      }).catch(function () {});
    }

    function pollPeers() {
      fetch(listUrl)
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (map) {
          if (!map || typeof map !== 'object') {
            state.status = 'live';
            recomputeOnline();
            return;
          }
          var now = Date.now();
          var fresh = Object.create(null);
          Object.keys(map).forEach(function (id) {
            var item = map[id];
            var t = item && typeof item.t === 'number' ? item.t : 0;
            if (t > 0 && now - t <= cfg.ttlMs && t - now <= 180000) {
              fresh[id] = now;
            }
          });
          remotePeers = fresh;
          state.status = 'live';
          recomputeOnline();
        })
        .catch(function () {
          state.status = navigator.onLine === false ? 'offline' : 'local';
          notify();
        });
    }

    pushSelf();
    pollPeers();
    heartbeatTimer = setInterval(pushSelf, cfg.heartbeatMs);
    firebaseTimer = setInterval(pollPeers, 15000);

    var cleanFb = function () {
      closing = true;
      clearMqttTimers();
      if (firebaseTimer) clearInterval(firebaseTimer);
      try {
        fetch(presenceUrl, { method: 'DELETE', keepalive: true }).catch(function () {});
      } catch (_e) {
      }
    };
    window.addEventListener('pagehide', cleanFb);
    window.addEventListener('beforeunload', cleanFb);
  }

  function fetchVisitCount() {
    if (typeof fetch !== 'function' || !cfg.visitCounterNamespace || !cfg.visitCounterKey) return;
    var ns = encodeURIComponent(cfg.visitCounterNamespace);
    var key = encodeURIComponent(cfg.visitCounterKey);
    var counted = false;
    try {
      counted = sessionStorage.getItem(VISIT_SESSION_KEY) === '1';
    } catch (_e) {
    }
    var endpoint = counted
      ? 'https://abacus.jasoncameron.dev/get/' + ns + '/' + key
      : 'https://abacus.jasoncameron.dev/hit/' + ns + '/' + key;

    fetch(endpoint)
      .then(function (res) {
        if (res.status === 404 && counted) {
          return fetch('https://abacus.jasoncameron.dev/hit/' + ns + '/' + key);
        }
        return res;
      })
      .then(function (res) { return res && res.ok ? res.json() : null; })
      .then(function (data) {
        if (data && typeof data.value === 'number' && Number.isFinite(data.value)) {
          state.totalVisits = data.value;
          saveCachedVisits(data.value);
          if (!counted) {
            try { sessionStorage.setItem(VISIT_SESSION_KEY, '1'); } catch (_e) {}
          }
          notify();
        }
      })
      .catch(function () {
        // Keep cached value silently when offline or blocked
      });
  }

  function start(onUpdate) {
    if (typeof onUpdate === 'function') listeners.push(onUpdate);
    if (started) {
      notify();
      return;
    }
    started = true;
    setupBroadcastChannel();
    recomputeOnline();
    fetchVisitCount();

    pruneTimer = setInterval(recomputeOnline, 15000);

    if (cfg.firebaseDatabaseUrl && String(cfg.firebaseDatabaseUrl).trim()) {
      startFirebaseMode();
    } else {
      connectMqtt();
      var onLeave = function () {
        broadcastBye();
        disconnectMqttClean();
      };
      window.addEventListener('pagehide', onLeave);
      window.addEventListener('beforeunload', onLeave);
    }

    window.addEventListener('online', function () {
      if (!closing && !ws && !cfg.firebaseDatabaseUrl) {
        reconnectDelay = 3000;
        connectMqtt();
      }
      fetchVisitCount();
    });
    window.addEventListener('offline', function () {
      state.status = 'offline';
      notify();
    });
  }

  function getState() {
    return {
      online: state.online,
      totalVisits: state.totalVisits,
      status: state.status,
      mode: state.mode
    };
  }

  window.OnTin.Presence = {
    start: start,
    getState: getState,
    _codec: MqttCodec
  };
})();
