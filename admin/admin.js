// Lucide icon geometry is distributed under the ISC license (see LICENSE-lucide.txt).
const icons = {
  download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"],
  copy: ["M9 9h13v13H9z", "M5 15H2V2h13v3"],
  share: ["M12 16V3", "m7 8 5-5 5 5", "M5 13v8h14v-8"],
  view: ["M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6"],
  reboot: ["M21 12a9 9 0 1 1-2.64-6.36", "M21 3v6h-6"],
  revoke: ["M3 6h18", "M19 6v14H5V6", "M8 6V3h8v3", "M10 10v6M14 10v6"],
  approve: ["m20 6-11 11-5-5"], reject: ["m18 6-12 12", "M6 6l12 12"],
};
const labels = { pending: "Не использован", active: "Активирован", revoked: "Отозван" };
export function controllerRole(item) {
  if (typeof item?.version !== "string" || !item.version) return "Роль не определена";
  if (item.version.endsWith("-led-test")) return "Тестовый контроллер";
  const barrier = item.version.endsWith("-barrier");
  if (barrier !== (item.target === "esp32s3-barrier")) return "Роль не подтверждена";
  return barrier ? "Шлагбаум" : "Калитка";
}
function compatibleFirmware(controller, image) {
  return controller != null && image.target === controller.target &&
    ["Калитка", "Шлагбаум", "Тестовый контроллер"].includes(controllerRole(controller)) && controllerRole(controller) === controllerRole(image);
}
function firmwareVersion(version) {
  const match = /^(\d+(?:\.\d+)*)(?:-[A-Za-z0-9._-]+)?$/.exec(version || "");
  return match ? match[1].split(".").map(BigInt) : [];
}
function compareFirmwareVersions(left, right) {
  const a = firmwareVersion(left), b = firmwareVersion(right);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0n, y = b[i] ?? 0n;
    if (x !== y) return x > y ? 1 : -1;
  }
  return 0;
}
function firmwareRegistryDowngrade(controller, image) {
  const expandable = (version) => /^(\d+)\.(\d+)\.(\d+)(?:-[A-Za-z0-9._-]+)?$/.test(version || "") && compareFirmwareVersions(version, "2.2.0") >= 0;
  return expandable(controller?.version) && !expandable(image.version);
}
const diagnosticStages = { wifi: "Wi-Fi", ble: "Bluetooth", activation: "Активация", registry: "Синхронизация доступа", identity: "Проверка контроллера" };
const diagnosticCodes = { prerequisite_wifi: "Нет Wi-Fi", prerequisite_time: "Время не подтверждено", prerequisite_config: "Нет настроек", http_begin: "Не удалось начать HTTPS", transport: "Ошибка соединения", http_status: "Ответ HTTP", body_parse: "Ошибка чтения ответа", sync_failed: "Синхронизация не завершена", success: "Успешно", disconnected: "Соединение разорвано", connected: "Соединение установлено", advertising_failed: "Ошибка объявления Bluetooth", advertising_restarted: "Объявление Bluetooth возобновлено", idle_timeout: "Соединение закрыто из-за бездействия", state_recovered: "Состояние Bluetooth восстановлено", hello: "Запрос соединения получен", command_received: "Команда открытия получена", result_ready: "Ответ на команду подготовлен", relay_pulse: "Сигнал открытия подан на реле", connection_failed: "Ошибка подключения Bluetooth", advertising_refreshed: "Объявление Bluetooth обновлено", host_stalled: "Обработка Bluetooth не отвечает" };
const crashReasons = { abort: "Программная аварийная остановка", exception: "Исключение", watchdog: "Сторожевой таймер", other: "Другая авария" };
const errorLabels = {
  PASSKEY_REQUIRED: "Сеанс завершён. Войдите снова.",
  PASSWORD_INVALID: "Неверный пароль или парольный вход недоступен для этого администратора.",
  PASSWORD_LOGIN_FAILED: "Неверный пароль или парольный вход недоступен для этого администратора.",
  PASSWORD_TRY_LATER: "Слишком много попыток входа. Повторите позже.",
  PASSKEY_NOT_APPROVED: "Этот Passkey ещё не одобрен владельцем или его права отозваны.",
  PASSKEY_VERIFICATION_FAILED: "Не удалось подтвердить Passkey. Начните заново.",
  OWNER_SETUP_REQUIRED: "Владелец ещё не завершил первоначальную настройку.",
  BOOTSTRAP_INVALID: "Код первоначальной настройки недействителен или уже использован.",
  CHALLENGE_EXPIRED: "Время подтверждения истекло. Начните заново.",
  OWNER_REQUIRED: "Это действие доступно только владельцу.",
  GATE_CAPACITY: "Нет свободных мест для этого количества QR.",
  INVALID_APARTMENT: "Введите номер квартиры, например 60/2.",
  QUANTITY_1_TO_50: "Допустимо от 1 до 50 QR в одном пакете.",
  BLUETOOTH_REQUIRED: "Для активации разрешите Bluetooth хотя бы для калитки или шлагбаума.",
  CSRF_REQUIRED: "Сеанс недействителен. Завершите его и войдите снова.",
  SESSION_REVOKED: "Сеанс завершён: доступ отозван. Войдите снова.",
  LAST_OWNER_PASSKEY: "Нельзя отозвать последний действующий Passkey владельца.",
  OWNER_CANNOT_BE_DISABLED: "Нельзя отключить владельца.",
  FINGERPRINT_MISMATCH: "Отпечаток изменился. Обновите список запросов.",
  NAME_AND_DEVICE_REQUIRED: "Укажите имя и название устройства.",
  DOWNLOAD_UNAVAILABLE: "Скачивание недоступно: QR отозван или исходный файл не сохранён.",
  PENDING_LIMIT: "Слишком много ожидающих запросов. Обратитесь к владельцу.",
  PASSKEY_ALREADY_REGISTERED: "Этот Passkey уже зарегистрирован.",
  REQUEST_NOT_FOUND: "Запрос уже обработан. Обновите список.",
  REVOCATION_CONFIRMATION_MISMATCH: "Сведения об отзыве изменились. Обновите историю.",
  TRY_LATER: "Слишком много запросов. Повторите позже.",
  SESSION_CHANGED: "Сеанс изменился. Повторите действие после входа.",
  INVALID_RESPONSE: "Сервер вернул некорректный ответ. Повторите соединение.",
  MANAGEMENT_DISABLED: "Удалённое управление пока не включено на сервере.",
  REMOTE_DISABLED: "Удалённый доступ пока не включён на сервере.",
  REMOTE_PASSKEY_REQUIRED: "Для удалённого доступа войдите с Passkey владельца.",
  REMOTE_KEY_UNAVAILABLE: "Ключ недоступен или отозван. Обновите список.",
  INVALID_REMOTE_QUERY: "Проверьте фильтры журнала.",
  INVALID_REMOTE_REQUEST: "Проверьте параметры удалённого доступа.",
  INVALID_LIMIT: "Лимит превышает допустимое значение.",
  CONTROLLER_UNKNOWN: "Контроллер больше не доступен. Обновите список.",
  FIRMWARE_UNKNOWN: "Эта прошивка недоступна. Обновите список.",
  FIRMWARE_TARGET_MISMATCH: "Прошивка не подходит для выбранной модели контроллера.",
  FIRMWARE_REGISTRY_DOWNGRADE: "Откат ниже 2.2.0 недоступен: старая прошивка не поддерживает установленный реестр доступа.",
  WIFI_INVALID: "Проверьте имя сети и пароль Wi-Fi.",
  INVALID_WIFI: "Проверьте имя сети и пароль Wi-Fi.",
  INVALID_WIFI_PASSWORD: "Проверьте пароль новой сети Wi-Fi.",
  INVALID_WIFI_SSID: "Проверьте имя новой сети Wi-Fi.",
  CONTROLLER_NOT_REGISTERED: "Контроллер не зарегистрирован. Обновите список.",
  CONTROLLER_COMMAND_PENDING: "У контроллера уже есть незавершённое задание. Дождитесь результата и обновите список.",
  CONTROLLER_GATE_MISMATCH: "Контроллер зарегистрирован для другой калитки. Обновите список.",
  FIRMWARE_NOT_STAGED: "Прошивка больше не доступна. Обновите список.",
  FIRMWARE_VERSION_MISMATCH: "Версия прошивки изменилась. Обновите список.",
};

export class ApiError extends Error {
  constructor(code, status = 0) { super(code); this.code = code; this.status = status; }
}

export function diagnosticTime(value) {
  return new Date(value * 1000).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function openingJournal(value, object = null) {
  const positive = (number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(number) && number > 0 && number <= max;
  const validId = (number) => object === null ? positive(number) : Number.isSafeInteger(number) && number !== 0;
  if (!value || !Array.isArray(value.entries) || value.entries.length > 100 || (value.next_before_id !== null && !validId(value.next_before_id))) throw new ApiError("INVALID_RESPONSE");
  let previous = Infinity; const ids = new Set();
  const entries = value.entries.map((item) => {
    if (!item || !validId(item.id) || ids.has(item.id) || (object === null && item.id >= previous) || (item.occurred_at !== null && !positive(item.occurred_at, 4102444800)) ||
        (item.apartment !== null && (typeof item.apartment !== "string" || !/^[0-9]{1,5}(?:\/[0-9]{1,5})?$/.test(item.apartment))) ||
        (item.qr_number !== null && !positive(item.qr_number))) throw new ApiError("INVALID_RESPONSE");
    previous = item.id; ids.add(item.id);
    if (item.object !== undefined && !["barrier", "wicket"].includes(item.object)) throw new ApiError("INVALID_RESPONSE");
    if (item.method !== undefined && item.method !== null && !["ble", "remote", "unknown"].includes(item.method)) throw new ApiError("INVALID_RESPONSE");
    return { id: item.id, occurred_at: item.occurred_at, apartment: item.apartment, qr_number: item.qr_number,
      ...(item.object === undefined ? {} : { object: item.object }), ...(item.method === undefined ? {} : { method: item.method }) };
  });
  if (value.next_before_id !== null && (!entries.length || value.next_before_id !== entries[entries.length - 1].id)) throw new ApiError("INVALID_RESPONSE");
  return { entries, next_before_id: value.next_before_id };
}

export function controllerDiagnostics(value, deviceId) {
  const integer = (number, min = 0, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(number) && number >= min && number <= max;
  const boot = (id) => typeof id === "string" && /^[a-f0-9]{16}$/.test(id);
  if (!value || value.device_id !== deviceId || !/^[a-f0-9]{12}$/.test(deviceId) || typeof value.gate_id !== "string" || !Array.isArray(value.events) || value.events.length > 128 || (value.last_received !== null && !integer(value.last_received))) throw new ApiError("INVALID_RESPONSE");
  let snapshot = null;
  if (value.snapshot !== null) {
    const s = value.snapshot;
    if (!s || !boot(s.boot_id) || typeof s.firmware !== "string" || !/^[A-Za-z0-9._+-]{1,48}$/.test(s.firmware) ||
        ![s.wifi_connected, s.trusted_time, s.registry_valid].every((field) => typeof field === "boolean") ||
        (s.wifi_rssi !== null && !integer(s.wifi_rssi, -127, 0)) || ![s.uptime_ms, s.seq, s.dropped_events].every((field) => integer(field)) ||
        ![s.free_heap, s.min_heap].every((field) => integer(field, 0, 64 * 1024 * 1024)) || !integer(s.registry_count, 0, 131072) || !integer(s.reset_reason, 0, 32) || value.last_received === null) throw new ApiError("INVALID_RESPONSE");
    snapshot = { boot_id: s.boot_id, firmware: s.firmware, wifi_rssi: s.wifi_rssi, wifi_connected: s.wifi_connected, trusted_time: s.trusted_time, registry_valid: s.registry_valid, registry_count: s.registry_count, uptime_ms: s.uptime_ms, seq: s.seq, dropped_events: s.dropped_events, free_heap: s.free_heap, min_heap: s.min_heap, reset_reason: s.reset_reason };
    for (const field of ["ble_peers", "ble_peers_peak", "ble_advertising", "ble_idle_ms", "ble_connection_ms", "ble_host_age_ms", "ble_host_queued", "ble_adv_age_ms"]) {
      if (!Object.hasOwn(s, field)) continue;
      const valid = ["ble_advertising", "ble_host_queued"].includes(field) ? typeof s[field] === "boolean" : ["ble_peers", "ble_peers_peak"].includes(field) ? integer(s[field], 0, 4) : s[field] === null || integer(s[field], 0, s.uptime_ms);
      if (!valid) throw new ApiError("INVALID_RESPONSE");
      snapshot[field] = s[field];
    }
    for (const field of ["ble_host_runs", "ble_adv_refreshes", "ble_adv_refresh_failures", "ble_connect_failures", "ble_host_stalls", "ble_recovery_restarts"]) {
      if (!Object.hasOwn(s, field)) continue;
      if (!integer(s[field], 0, field === "ble_recovery_restarts" ? 3 : 0xffffffff)) throw new ApiError("INVALID_RESPONSE");
      snapshot[field] = s[field];
    }
    for (const field of ["ble_last_connect_status", "ble_last_disconnect_reason"]) {
      if (!Object.hasOwn(s, field)) continue;
      if (s[field] !== null && !integer(s[field], 0, 65535)) throw new ApiError("INVALID_RESPONSE");
      snapshot[field] = s[field];
    }
    if (Object.hasOwn(s, "ble_address")) {
      if (typeof s.ble_address !== "string" || !/^[a-f0-9]{12}$/.test(s.ble_address) || ["000000000000", "ffffffffffff"].includes(s.ble_address) || (parseInt(s.ble_address.slice(0, 2), 16) & 1)) throw new ApiError("INVALID_RESPONSE");
      snapshot.ble_address = s.ble_address;
    }
    for (const field of ["ble_service_handle", "ble_command_handle", "ble_challenge_handle", "ble_result_handle"]) {
      if (!Object.hasOwn(s, field)) continue;
      if (!integer(s[field], 1, 65535)) throw new ApiError("INVALID_RESPONSE");
      snapshot[field] = s[field];
    }
    if (Object.hasOwn(s, "nimble_stack_free")) {
      if (s.nimble_stack_free !== null && !integer(s.nimble_stack_free, 0, 65536)) throw new ApiError("INVALID_RESPONSE");
      snapshot.nimble_stack_free = s.nimble_stack_free;
    }
  } else if (value.last_received !== null) throw new ApiError("INVALID_RESPONSE");
  const events = value.events.map((e) => {
    if (!e || !boot(e.boot_id) || !integer(e.seq, 1) || !integer(e.uptime_ms) || !Object.hasOwn(diagnosticStages, e.stage) || !Object.hasOwn(diagnosticCodes, e.code) ||
        !integer(e.http_status, 0, 599) || (e.http_status > 0 && e.http_status < 100) || !integer(e.tls_error, -2147483648, 2147483647) || !integer(e.wifi_reason, 0, 255) || !integer(e.received_at)) throw new ApiError("INVALID_RESPONSE");
    const event = { boot_id: e.boot_id, seq: e.seq, uptime_ms: e.uptime_ms, stage: e.stage, code: e.code, http_status: e.http_status, tls_error: e.tls_error, wifi_reason: e.wifi_reason, received_at: e.received_at };
    if (["connection_failed", "advertising_refreshed", "host_stalled"].includes(e.code) && e.stage !== "ble") throw new ApiError("INVALID_RESPONSE");
    if (Object.hasOwn(e, "ble_reason")) {
      if (e.stage !== "ble" || !integer(e.ble_reason, 0, 65535)) throw new ApiError("INVALID_RESPONSE");
      event.ble_reason = e.ble_reason;
    }
    if (Object.hasOwn(e, "apartment")) {
      if (e.stage !== "ble" || e.code !== "relay_pulse" || typeof e.apartment !== "string" || !/^[0-9]{1,5}(?:\/[0-9]{1,5})?$/.test(e.apartment)) throw new ApiError("INVALID_RESPONSE");
      event.apartment = e.apartment;
    }
    if (Object.hasOwn(e, "occurred_at")) {
      if (!integer(e.occurred_at, 1, 4102444800)) throw new ApiError("INVALID_RESPONSE");
      event.occurred_at = e.occurred_at;
    }
    return event;
  });
  if (value.crashes !== undefined && (!Array.isArray(value.crashes) || value.crashes.length > 16)) throw new ApiError("INVALID_RESPONSE");
  const crashes = (value.crashes ?? []).map((c) => {
    if (!c || typeof c.id !== "string" || !/^[a-f0-9]{32}$/.test(c.id) || typeof c.firmware !== "string" || !/^[A-Za-z0-9._+-]{1,48}$/.test(c.firmware) ||
        !Object.hasOwn(crashReasons, c.reason) || !integer(c.core, 0, 1) || !integer(c.pc, 0, 0xffffffff) || !integer(c.received_at) ||
        !Array.isArray(c.backtrace) || c.backtrace.length > 16 || !c.backtrace.every((a) => integer(a, 0, 0xffffffff)) ||
        typeof c.backtrace_corrupt !== "boolean" || typeof c.backtrace_continues !== "boolean") throw new ApiError("INVALID_RESPONSE");
    return { id: c.id, firmware: c.firmware, reason: c.reason, core: c.core, pc: c.pc, received_at: c.received_at,
      backtrace: [...c.backtrace], backtrace_corrupt: c.backtrace_corrupt, backtrace_continues: c.backtrace_continues };
  });
  return { device_id: deviceId, snapshot, events, crashes, last_received: value.last_received };
}

export function decodeBase64url(value) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]+$/.test(value)) throw new ApiError("INVALID_RESPONSE");
  const text = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(text + "=".repeat((4 - text.length % 4) % 4)), (c) => c.charCodeAt(0));
}

export function encodeBase64url(value) {
  return btoa(String.fromCharCode(...new Uint8Array(value))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function credentialOptions(value, registration = false) {
  const options = { ...value, challenge: decodeBase64url(value.challenge) };
  if (registration) options.user = { ...value.user, id: decodeBase64url(value.user.id) };
  for (const name of ["allowCredentials", "excludeCredentials"]) {
    if (value[name]) options[name] = value[name].map((item) => ({ ...item, id: decodeBase64url(item.id) }));
  }
  return options;
}

export function serializeCredential(credential) {
  if (!credential || credential.type !== "public-key") throw new ApiError("PASSKEY_VERIFICATION_FAILED");
  const response = { clientDataJSON: encodeBase64url(credential.response.clientDataJSON) };
  for (const name of ["attestationObject", "authenticatorData", "signature", "userHandle"]) {
    if (credential.response[name] != null) response[name] = encodeBase64url(credential.response[name]);
  }
  if (credential.response.getTransports) response.transports = credential.response.getTransports();
  return { id: credential.id, rawId: encodeBase64url(credential.rawId), type: credential.type, response,
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
    authenticatorAttachment: credential.authenticatorAttachment ?? null };
}

export function downloadFilename(header, fallback) {
  const extended = header?.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  const quoted = header?.match(/filename\s*=\s*"([^"]*)"/i);
  const plain = header?.match(/filename\s*=\s*([^;]+)/i);
  let name = quoted?.[1] ?? plain?.[1]?.trim() ?? fallback;
  if (extended) { try { name = decodeURIComponent(extended[1]); } catch { name = fallback; } }
  name = name.replace(/[\/\\\x00-\x1f\x7f]/g, "_").replace(/^\.+/, "").slice(0, 180);
  return name || fallback;
}

export function sharePreparedFile(delivery, file) {
  if (typeof delivery?.share !== "function") throw new ApiError("SHARE_UNAVAILABLE");
  // Some vendor browsers expose share() without a working canShare(). Let the
  // native API validate the file; files-only avoids silently sharing empty text.
  return delivery.share({ files: [file] });
}

export function collageLayout(sizes) {
  if (!sizes.length || sizes.length > 50 || sizes.some(({ width, height }) => !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 4096 || height > 4096)) throw new ApiError("INVALID_RESPONSE");
  const columns = Math.ceil(Math.sqrt(sizes.length)), rows = Math.ceil(sizes.length / columns);
  const width = Math.max(...sizes.map((size) => size.width)), height = Math.max(...sizes.map((size) => size.height));
  // Bound canvas memory on phones; power-of-two scaling keeps QR modules crisp.
  const divisor = 2 ** Math.max(0, Math.ceil(Math.log2(Math.sqrt(columns * rows * (width + 16) * (height + 16) / 14000000))));
  const tileWidth = Math.ceil(width / divisor) + 16, tileHeight = Math.ceil(height / divisor) + 16;
  return { columns, rows, divisor, tileWidth, tileHeight, width: columns * tileWidth, height: rows * tileHeight };
}

export async function qrCollage(blobs, doc) {
  async function withImage(blob, action) {
    const url = URL.createObjectURL(blob), image = doc.createElement("img");
    try { image.src = url; await image.decode(); return action(image); }
    finally { image.src = ""; URL.revokeObjectURL(url); }
  }
  const sizes = [];
  for (const blob of blobs) sizes.push(await withImage(blob, (image) => ({ width: image.naturalWidth, height: image.naturalHeight })));
  const layout = collageLayout(sizes), canvas = doc.createElement("canvas"); canvas.width = layout.width; canvas.height = layout.height;
  try {
    const context = canvas.getContext("2d"); if (!context) throw new ApiError("INVALID_RESPONSE");
    context.fillStyle = "white"; context.fillRect(0, 0, canvas.width, canvas.height); context.imageSmoothingEnabled = false;
    for (let index = 0; index < blobs.length; index++) await withImage(blobs[index], (image) => context.drawImage(image, (index % layout.columns) * layout.tileWidth + 8, Math.floor(index / layout.columns) * layout.tileHeight + 8, image.naturalWidth / layout.divisor, image.naturalHeight / layout.divisor));
    return await new Promise((resolve, reject) => canvas.toBlob((blob) => blob ? resolve(blob) : reject(new ApiError("INVALID_RESPONSE")), "image/png"));
  } finally { canvas.width = canvas.height = 0; }
}

export class SessionClient {
  #session = null;
  #epoch = 0;
  #timer = null;
  constructor({ apiBase, fetchImpl = globalThis.fetch.bind(globalThis), onExpired = () => {}, now = () => Date.now(), timer = globalThis, storage = null, persistentStorage = null }) {
    this.base = new URL(apiBase); this.fetchImpl = fetchImpl; this.onExpired = onExpired; this.now = now; this.timer = timer;
    this.storage = storage; this.persistentStorage = persistentStorage; this.storageKey = `austria-key-admin-session:${this.base.href}`;
  }
  get generation() { return this.#epoch; }
  get state() { return { authenticated: this.#session?.authenticated === true, principal: this.#session?.principal ? { ...this.#session.principal } : null }; }
  get available() { return this.#session !== null; }
  get remoteAllowed() { return this.#session?.authenticated === true && ["owner", "admin"].includes(this.#session.principal?.role) && this.#session.auth_method === "passkey"; }
  get remoteManageAllowed() { return this.remoteAllowed && this.#session.principal?.role === "owner"; }
  clear() {
    this.#epoch++; this.timer.clearTimeout(this.#timer); this.#timer = null; this.#session = null;
    for (const storage of [this.storage, this.persistentStorage]) { try { storage?.removeItem(this.storageKey); } catch { /* Storage may be disabled. */ } }
  }
  install(value, { remember = false } = {}) {
    const persistent = value?.auth_method === "password" && value.persistent === true && value.expires_at === 0;
    if (!value || typeof value.session_token !== "string" || value.session_token.length < 32 ||
        typeof value.csrf_token !== "string" || value.csrf_token.length < 32 ||
        !Number.isFinite(value.expires_at) || (!persistent && value.expires_at * 1000 <= this.now()) || (persistent && value.authenticated !== true) ||
        value.rp_id !== "austria-key.github.io" || value.webauthn_origin !== "https://austria-key.github.io" ||
        typeof value.authenticated !== "boolean" || (value.authenticated && (!value.principal ||
          !["owner", "admin"].includes(value.principal.role) || typeof value.principal.id !== "string" || typeof value.principal.name !== "string"))) {
      throw new ApiError("INVALID_RESPONSE");
    }
    this.clear();
    this.#session = { session_token: value.session_token, csrf_token: value.csrf_token, expires_at: value.expires_at,
      authenticated: value.authenticated, principal: value.authenticated ? { id: value.principal.id, name: value.principal.name, role: value.principal.role } : null,
      rp_id: value.rp_id, webauthn_origin: value.webauthn_origin, auth_method: value.auth_method, persistent: persistent };
    if (value.authenticated) {
      const storage = persistent && remember ? this.persistentStorage : this.storage;
      try { storage?.setItem(this.storageKey, JSON.stringify(this.#session)); } catch { /* Login still works without persistence. */ }
    }
    if (persistent) return;
    const generation = this.#epoch;
    this.#timer = this.timer.setTimeout(() => {
      if (generation !== this.#epoch) return;
      this.clear(); this.onExpired(new ApiError("PASSKEY_REQUIRED", 401));
    }, Math.min(value.expires_at * 1000 - this.now(), 2147483647));
  }
  async guest() {
    const generation = this.#epoch;
    const value = await this.request("auth/session", { body: {}, anonymous: true });
    if (generation !== this.#epoch) throw new ApiError("SESSION_CHANGED");
    this.install(value); return this.state;
  }
  async resume() {
    let saved, remember = false;
    try {
      let serialized = this.storage?.getItem(this.storageKey);
      if (!serialized) { serialized = this.persistentStorage?.getItem(this.storageKey); remember = !!serialized; }
      saved = JSON.parse(serialized ?? "null");
    }
    catch { this.clear(); }
    if (!saved?.authenticated) { this.clear(); return this.guest(); }
    try { this.install(saved, { remember }); }
    catch { this.clear(); return this.guest(); }
    // Never expose a stored role until the server has confirmed this session.
    this.#session.authenticated = false; this.#session.principal = null;
    const generation = this.#epoch;
    try {
      const state = await this.request("state", { notifyExpired: false });
      this.install({ ...state, session_token: saved.session_token }, { remember });
      return this.state;
    } catch (error) {
      if (error.status === 401) return this.guest();
      if (generation === this.#epoch) { this.timer.clearTimeout(this.#timer); this.#timer = null; this.#session = null; }
      throw error;
    }
  }
  async #bounded(operation) {
    const controller = new AbortController();
    let deadline;
    const timeout = new Promise((_, reject) => {
      deadline = this.timer.setTimeout(() => { controller.abort(); reject(new ApiError("NETWORK_ERROR")); }, 20000);
    });
    try { return await Promise.race([operation(controller.signal), timeout]); }
    finally { this.timer.clearTimeout(deadline); }
  }
  async request(path, { body, anonymous = false, blob = false, notifyExpired = true } = {}) {
    const url = new URL(path, this.base);
    if (url.origin !== this.base.origin || !url.pathname.startsWith(this.base.pathname) || url.hash) throw new ApiError("INVALID_RESPONSE");
    const generation = this.#epoch;
    const headers = { Accept: blob ? "image/png, application/zip" : "application/json" };
    if (!anonymous) {
      const persistent = this.#session?.auth_method === "password" && this.#session.persistent === true && this.#session.expires_at === 0;
      if (!this.#session || (!persistent && this.#session.expires_at * 1000 <= this.now())) {
        this.clear(); this.onExpired(new ApiError("PASSKEY_REQUIRED", 401)); throw new ApiError("PASSKEY_REQUIRED", 401);
      }
      headers.Authorization = `Bearer ${this.#session.session_token}`;
      if (body !== undefined) headers["X-CSRF-Token"] = this.#session.csrf_token;
    }
    if (body !== undefined) headers["Content-Type"] = "application/json";
    return this.#bounded(async (signal) => {
    let response;
    try {
      response = await this.fetchImpl(url.href, { method: body === undefined ? "GET" : "POST", headers,
        body: body === undefined ? undefined : JSON.stringify(body), credentials: "omit", cache: "no-store", redirect: "error", referrerPolicy: "no-referrer", signal });
    } catch {
      if (generation !== this.#epoch) throw new ApiError("SESSION_CHANGED");
      throw new ApiError("NETWORK_ERROR");
    }
    if (signal.aborted) throw new ApiError("NETWORK_ERROR");
    if (generation !== this.#epoch) throw new ApiError("SESSION_CHANGED");
    if (!response.ok) {
      let code; try { code = (await response.json()).error; } catch { /* Do not show server HTML or arbitrary messages. */ }
      if (signal.aborted) throw new ApiError("NETWORK_ERROR");
      if (generation !== this.#epoch) throw new ApiError("SESSION_CHANGED");
      const error = new ApiError(typeof code === "string" ? code : "REQUEST_FAILED", response.status);
      if (response.status === 401 && !anonymous) { this.clear(); if (notifyExpired) this.onExpired(error); }
      throw error;
    }
    if (blob) {
      const contentType = response.headers.get("Content-Type")?.split(";")[0];
      if (!["image/png", "application/zip"].includes(contentType)) throw new ApiError("INVALID_RESPONSE");
      const data = await response.blob();
      if (signal.aborted) throw new ApiError("NETWORK_ERROR");
      if (generation !== this.#epoch) throw new ApiError("SESSION_CHANGED");
      return { data, disposition: response.headers.get("Content-Disposition") };
    }
    let value; try { value = await response.json(); } catch { throw new ApiError("INVALID_RESPONSE"); }
    if (signal.aborted) throw new ApiError("NETWORK_ERROR");
    if (generation !== this.#epoch) throw new ApiError("SESSION_CHANGED");
    return value;
    });
  }
}

export function requestNumberPreference(storage, apiBase) {
  const key = `austria-key-admin-request:${new URL(apiBase).href}`;
  return {
    read() {
      try { const value = storage?.getItem(key); const number = Number(value);
        return value && /^[1-9][0-9]*$/.test(value) && Number.isSafeInteger(number) ? String(number) : "";
      } catch { return ""; }
    },
    save(value) {
      try { const number = Number(value);
        if (Number.isSafeInteger(number) && number > 0) storage?.setItem(key, String(number));
        else storage?.removeItem(key);
      } catch { /* Remembering a public request number is optional. */ }
    },
  };
}

export async function saveBrowserPassword(credentials, PasswordCredential, account, password) {
  if (!credentials?.store || typeof PasswordCredential !== "function") return;
  try { await credentials.store(new PasswordCredential({ id: account.id, name: account.name, password })); }
  catch { /* Password Manager is optional and must not undo a successful login. */ }
}

export function createAdminApp({ document: doc, apiBase, fetchImpl, credentials = globalThis.navigator?.credentials, passwordCredential = globalThis.PasswordCredential, delivery = globalThis.navigator, clipboardItem = globalThis.ClipboardItem, saveBlob, timer, now, storage = null, preferenceStorage = null, persistentStorage = null, mountRemoteAdmin = null }) {
  const $ = (id) => doc.getElementById(id);
  const requestPreference = requestNumberPreference(preferenceStorage, apiBase);
  $("login-request-number").value = requestPreference.read();
  let busy = false, historySequence = 0, accountSequence = 0, destroyed = false, authMode = "passkey", passwordAccounts = [];
  let deliveryKeys = [], previewUrls = [];
  let controllerSequence = 0, controllers = [], firmwareImages = [];
  let openingsSequence = 0, openingsCursor = null, openingIds = new Set(), openingsApartment = "", openingsObject = "barrier";
  let diagnosticsSequence = 0, diagnosticsDevice = null;
  const issueRights = { ble_wicket: $("issue-ble-wicket"), ble_gate: $("issue-ble-gate"), remote_open: $("issue-remote-open") };
  let savedBarrierRights = null;
  const client = new SessionClient({ apiBase, fetchImpl, timer, now, storage, persistentStorage, onExpired: (error) => { resetPrivate(); message(errorText(error), true); connect(false); } });
  const el = (tag, value, className) => { const node = doc.createElement(tag); if (value != null) node.textContent = value; if (className) node.className = className; return node; };
  function appendLabeledRow(id, row) {
    const body = $(id);
    const headers = body.parentNode?.tHead?.rows[0].cells;
    if (headers) Array.from(row.cells).forEach((cell, index) => { cell.dataset.label = headers[index].textContent; });
    body.append(row);
  }
  function icon(name) {
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
    for (const value of icons[name]) { const path = doc.createElementNS(svg.namespaceURI, "path"); path.setAttribute("d", value); svg.append(path); }
    return svg;
  }
  function iconButton(name, title, handler, danger = false) {
    const button = el("button", null, `icon-button${danger ? " danger" : ""}`); button.type = "button"; button.title = title; button.setAttribute("aria-label", title);
    button.append(icon(name)); button.addEventListener("click", handler); return button;
  }
  function errorText(error, mutation = false) {
    if (error?.name === "NotAllowedError" || error?.name === "AbortError") return "Подтверждение Passkey отменено или время ожидания истекло. Можно начать заново.";
    if (error?.code === "NETWORK_ERROR") return mutation ? "Ответ не получен. Проверьте историю перед повторным действием." : "Нет соединения с сервером. Повторите соединение.";
    if (error?.name === "SecurityError") return "Passkey недоступен на этом адресе. Откройте официальную панель администратора.";
    if (error?.name === "NotSupportedError") return "На этом устройстве или в этом браузере недоступно создание такого Passkey. Можно выбрать вход по паролю, если владелец подключил его к вашей учётной записи.";
    if (error?.name === "InvalidStateError") return "Этот ключ уже существует на устройстве. Попробуйте войти с Passkey или выбрать другой ключ.";
    return errorLabels[error?.code] ?? (error?.status === 429 ? "Слишком много запросов. Повторите позже." : "Не удалось выполнить действие. Обновите список или повторите вход.");
  }
  function message(text, error = false) { $("message").textContent = text; $("message").classList.toggle("error", error); $("message").hidden = !text; }
  function updateIssueRights() {
    const reserved = $("apartment").value.trim() === "0/9";
    const { ble_wicket, ble_gate, remote_open } = issueRights;
    if (reserved) {
      savedBarrierRights ??= [ble_gate.checked, remote_open.checked];
      ble_gate.checked = remote_open.checked = false;
    } else if (savedBarrierRights) {
      [ble_gate.checked, remote_open.checked] = savedBarrierRights;
      savedBarrierRights = null;
    }
    ble_wicket.disabled = busy;
    ble_gate.disabled = remote_open.disabled = busy || reserved;
    $("issue-reserved-note").hidden = !reserved;
    $("issue-activation-note").hidden = ble_wicket.checked || ble_gate.checked;
    if (ble_wicket.checked || ble_gate.checked) {
      ble_wicket.removeAttribute("aria-invalid"); ble_gate.removeAttribute("aria-invalid");
    }
  }
  function resetIssueRights() {
    savedBarrierRights = null;
    for (const box of Object.values(issueRights)) box.checked = true;
    updateIssueRights();
  }
  function updateControls() {
    const { authenticated, principal } = client.state;
    updateIssueRights();
    $("auth-view").hidden = authenticated; $("admin-view").hidden = !authenticated;
    $("logout").hidden = !authenticated; $("extra-passkey").hidden = !authenticated; $("identity").hidden = !authenticated;
    $("identity").textContent = authenticated ? `${principal.name} · ${principal.role === "owner" ? "Владелец" : "Администратор"}` : "";
    $("tab-accounts").hidden = !authenticated || principal.role !== "owner";
    if ($("tab-controllers")) $("tab-controllers").hidden = !authenticated || principal.role !== "owner";
    if ($("tab-openings")) $("tab-openings").hidden = !authenticated || principal.role !== "owner";
    if ($("tab-remote")) $("tab-remote").hidden = !authenticated;
    if ($("tab-more")) $("tab-more").hidden = !authenticated || principal.role !== "owner";
    if ($("key-nav")) $("key-nav").hidden = !authenticated || principal.role !== "owner" || ($("keys-view").hidden && !rightsOpen);
    for (const id of ["tab-keys", "tab-accounts", "tab-controllers", "tab-openings", "tab-remote", "tab-more", "key-history", "key-rights", "passkey-again"]) {
      if ($(id)) $(id).disabled = busy;
    }
    if ($("remote-view")) $("remote-view").inert = busy || !client.remoteAllowed;
    for (const id of ["login", "show-register", "extra-passkey", "register", "issue", "logout"]) $(id).disabled = busy || !client.available;
    for (const id of ["auth-passkey", "auth-password", "password-account", "password", "remember-password"]) $(id).disabled = busy;
    $("password-login").disabled = busy || !client.available || !passwordAccounts.some((account) => account.id === $("password-account").value && account.password_enabled);
    doc.querySelectorAll("#history button, #requests button, #requests select, #principals button, #batch-result button").forEach((node) => { node.disabled = busy || !authenticated; });
    doc.querySelectorAll("#controllers-view input, #controllers-view select, #controllers-view button").forEach((node) => { node.disabled = busy || !authenticated || principal?.role !== "owner"; });
    if ($("controller-wifi-submit")) $("controller-wifi-submit").disabled ||= !controllers.length;
    if ($("controller-firmware")) {
      const selected = controllers.find((item) => item.device_id === $("firmware-controller").value);
      const allowed = firmwareImages.filter((image) => compatibleFirmware(selected, image) && !firmwareRegistryDowngrade(selected, image));
      const unavailable = busy || !authenticated || principal?.role !== "owner";
      $("firmware-controller").disabled = unavailable || !controllers.some((item) => item.target != null);
      $("controller-firmware").disabled = unavailable || !allowed.length;
      $("controller-firmware-submit").disabled = unavailable || !allowed.some((image) => image.sha256 === $("controller-firmware").value);
    }
    for (const id of ["refresh-openings", "more-openings", "filter-openings", "openings-apartment"]) if ($(id)) $(id).disabled = busy || !authenticated || principal?.role !== "owner";
    for (const object of ["barrier", "wicket"]) if ($(`openings-${object}`)) $(`openings-${object}`).disabled = !authenticated || principal?.role !== "owner";
  }
  function resetPrivate() {
    remoteAdmin?.clear();
    selectView("keys");
    historySequence++; accountSequence++;
    openingsSequence++; openingsCursor = null; openingIds = new Set(); openingsApartment = ""; openingsObject = "barrier";
    updateOpeningTabs();
    if ($("openings-view")) {
      $("openings-view").hidden = true; $("openings").replaceChildren(); $("more-openings").hidden = true; $("openings-empty").hidden = true;
      $("openings-status").textContent = ""; $("tab-openings").classList.remove("selected"); $("tab-openings").removeAttribute("aria-current");
      $("openings-apartment").value = "";
    }
    controllerSequence++; controllers = []; firmwareImages = [];
    clearDiagnostics();
    if ($("controllers-view")) {
      $("controllers-view").hidden = true;
      for (const id of ["controllers", "wifi-controller", "firmware-controller", "controller-firmware"]) $(id).replaceChildren();
      $("controller-firmware-current").textContent = "Установлена: контроллер не выбран";
      $("controller-wifi-form").reset();
      $("tab-controllers").classList.remove("selected"); $("tab-controllers").removeAttribute("aria-current");
    }
    clearDelivery();
    for (const id of ["history", "requests", "principals", "batch-result", "registration-result"]) $(id).replaceChildren();
    $("batch-result").hidden = true; $("registration-result").hidden = true;
    $("register-panel").hidden = true; $("register-form").reset(); $("bootstrap-label").hidden = true;
    $("password").value = "";
    $("issue-form").reset(); $("filter-form").reset(); $("accounts-view").hidden = true; $("keys-view").hidden = false;
    $("issue-result").textContent = ""; $("issue-result").hidden = true;
    resetIssueRights();
    $("tab-keys").classList.add("selected"); $("tab-keys").setAttribute("aria-current", "page");
    $("tab-accounts").classList.remove("selected"); $("tab-accounts").removeAttribute("aria-current");
    if ($("confirm-dialog").open) $("confirm-dialog").close("cancel"); updateControls();
  }
  async function connect(clearMessage = true) {
    if (destroyed) return;
    $("retry-session").hidden = true; if (clearMessage) message("Соединение…");
    try { await client.resume(); updateControls(); if (clearMessage) message(""); if (client.state.authenticated) await loadHistory(); else if (authMode === "password") await loadPasswordAccounts(); }
    catch (error) { if (!destroyed) { message(errorText(error), true); $("retry-session").hidden = false; } }
    updateControls();
  }
  async function run(action, { mutation = false } = {}) {
    if (busy || destroyed) return;
    busy = true; updateControls();
    try { await action(); }
    catch (error) { if (error.code !== "SESSION_CHANGED") message(errorText(error, mutation), true); }
    finally { busy = false; updateControls(); }
  }
  function requireCredentials() { if (!credentials?.get || !credentials?.create) throw new ApiError("PASSKEY_VERIFICATION_FAILED"); }
  async function loadPasswordAccounts() {
    const result = await client.request("auth/password-accounts", { anonymous: true });
    if (!Array.isArray(result?.principals) || result.principals.some((account) => typeof account.id !== "string" || typeof account.name !== "string" || typeof account.password_enabled !== "boolean")) throw new ApiError("INVALID_RESPONSE");
    passwordAccounts = result.principals;
    const previous = $("password-account").value;
    $("password-account").replaceChildren();
    for (const account of passwordAccounts) {
      const option = el("option", `${account.name}${account.password_enabled ? "" : " — пароль не подключён"}`);
      option.value = account.id; option.disabled = !account.password_enabled; $("password-account").append(option);
    }
    const selected = passwordAccounts.find((account) => account.id === previous && account.password_enabled) ?? passwordAccounts.find((account) => account.password_enabled);
    $("password-account").value = selected?.id ?? "";
    $("password-accounts-empty").hidden = passwordAccounts.some((account) => account.password_enabled);
    updateControls();
  }
  function setAuthMode(mode) {
    authMode = mode; $("passkey-login-panel").hidden = mode !== "passkey"; $("password-login-panel").hidden = mode !== "password";
    $("register-panel").hidden = true; $("bootstrap").value = ""; $("password").value = "";
    for (const name of ["passkey", "password"]) {
      $("auth-" + name).classList.toggle("selected", mode === name); $("auth-" + name).setAttribute("aria-pressed", String(mode === name));
    }
    if (mode === "password") run(loadPasswordAccounts);
  }
  async function passwordLogin() {
    const account = passwordAccounts.find((value) => value.id === $("password-account").value && value.password_enabled);
    if (!account || !$("password").value) return;
    const password = $("password").value, remember = $("remember-password").checked;
    $("password").value = "";
    message("Проверка пароля…");
    const result = await client.request("auth/password-login", { body: { principal_id: account.id, password } });
    if (result.auth_method !== "password" || result.persistent !== true || result.expires_at !== 0 || result.principal?.id !== account.id) throw new ApiError("INVALID_RESPONSE");
    client.install(result, { remember }); resetPrivate(); updateControls(); message("");
    // Browser password storage is independent from retaining this session.
    void saveBrowserPassword(credentials, passwordCredential, account, password);
    await loadHistory();
  }
  async function login() {
    requireCredentials(); message("Подтвердите вход на устройстве…");
    const value = $("login-request-number").value;
    const body = value ? { request_number: Number(value) } : {};
    const challenge = await client.request("auth/login-options", { body });
    const generation = client.generation;
    const credential = await credentials.get({ publicKey: credentialOptions(challenge.options) });
    if (generation !== client.generation) throw new ApiError("SESSION_CHANGED");
    const result = await client.request("auth/login-verify", { body: { challenge_id: challenge.challenge_id, credential: serializeCredential(credential) } });
    client.install(result); resetPrivate(); updateControls(); message("");
    requestPreference.save(value);
    await loadHistory();
  }
  function showRegistration() {
    preparedRegistration = null;
    $("register-panel").hidden = false; $("registration-result").hidden = true; $("registration-result").replaceChildren();
    $("register-name").value = client.state.principal?.name ?? ""; $("register-name").focus();
  }
  let preparedRegistration = null;
  async function register() {
    requireCredentials(); $("registration-result").hidden = true;
    const body = { name: $("register-name").value.trim(), device_label: $("device-label").value.trim() };
    const prepared = preparedRegistration;
    if (prepared && prepared.name === body.name && prepared.label === body.device_label && prepared.generation === client.generation && prepared.expires > Date.now()) {
      preparedRegistration = null;
      message("Подтвердите создание Passkey на устройстве…");
      // A fresh button click keeps user activation available in mobile browsers.
      const credential = await credentials.create({ publicKey: credentialOptions(prepared.challenge.options, true) });
      if (prepared.generation !== client.generation) throw new ApiError("SESSION_CHANGED");
      const result = await client.request("auth/register-verify", { body: { challenge_id: prepared.challenge.challenge_id, credential: serializeCredential(credential) } });
      if (!Number.isInteger(result.request_number) || !/^[a-f0-9]{64}$/.test(result.fingerprint) || !["owner_ready", "pending"].includes(result.status)) throw new ApiError("INVALID_RESPONSE");
      requestPreference.save(result.request_number); $("login-request-number").value = String(result.request_number);
      $("registration-result").replaceChildren(el("strong", `Запрос № ${result.request_number}`), el("p", `Устройство: ${body.device_label}`), el("p", "Отпечаток:"), el("p", result.fingerprint, "fingerprint"), el("p", result.status === "owner_ready" ? "Passkey владельца создан. Теперь нажмите «Войти с Passkey»." : "Передайте номер и полный отпечаток владельцу. После одобрения войдите с этим Passkey."));
      $("registration-result").hidden = false; message(result.status === "owner_ready" ? "Первоначальная настройка завершена." : "Запрос ожидает одобрения владельца.");
      return;
    }
    if (!$("bootstrap-label").hidden && $("bootstrap").value) body.bootstrap = $("bootstrap").value;
    $("bootstrap").value = "";
    const challenge = await client.request("auth/register-options", { body });
    delete body.bootstrap;
    preparedRegistration = { challenge, name: body.name, label: body.device_label, generation: client.generation, expires: Date.now() + 240000 };
    message("Готово к подтверждению. Нажмите «Создать Passkey» ещё раз, чтобы открыть системное окно.");
  }
  async function confirm(title, text, label = "Подтвердить", danger = true) {
    if ($("confirm-dialog").open) return false;
    $("confirm-title").textContent = title; $("confirm-text").textContent = text;
    $("confirm-submit").textContent = label; $("confirm-submit").classList.toggle("danger", danger); $("confirm-submit").classList.toggle("primary", !danger);
    return new Promise((resolve) => { const dialog = $("confirm-dialog"); dialog.returnValue = ""; dialog.addEventListener("close", () => resolve(dialog.returnValue === "confirm"), { once: true }); dialog.showModal(); });
  }
  function date(value) { return new Date(value * 1000).toLocaleString("ru-RU", { timeZone: "Europe/Moscow", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  function clearDelivery() {
    if ($("qr-menu")?.open) $("qr-menu").close();
    $("qr-menu-image")?.removeAttribute("src");
    if ($("qr-menu-title")) $("qr-menu-title").textContent = "";
    previewUrls.forEach((url) => URL.revokeObjectURL(url)); previewUrls = []; deliveryKeys = [];
    $("batch-result").replaceChildren(); $("batch-result").hidden = true;
  }
  async function fileFor(path, filename) {
    const result = await client.request(path, { blob: true });
    return new File([result.data], downloadFilename(result.disposition, filename), { type: result.data.type });
  }
  async function saveFile(file) {
    if (saveBlob) { await saveBlob(file, file.name); return; }
    const url = URL.createObjectURL(file); const anchor = el("a"); anchor.href = url; anchor.download = file.name; anchor.hidden = true;
    doc.body.append(anchor); anchor.click(); anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function download(path, filename) { await saveFile(await fileFor(path, filename)); }
  function fileButtons(file, label, url, title) {
    const actions = el("div", null, "actions");
    const status = el("div", null, "message delivery-status");
    status.hidden = true; status.setAttribute("role", "status");
    const png = file.type === "image/png";
    const button = (name, text, action) => { const node = el("button", text); node.type = "button"; node.prepend(icon(name)); node.addEventListener("click", action); return node; };
    let attempt = 0;
    function begin() {
      const id = ++attempt, generation = client.generation;
      status.hidden = true; status.replaceChildren();
      return (text, error = false, manual = false) => {
        if (id !== attempt || generation !== client.generation || !actions.isConnected || $("keys-view").hidden) return;
        status.textContent = text; status.classList.toggle("error", error);
        if (manual && png) {
          const open = el("button", "Сохранить вручную", "text-button"); open.type = "button";
          open.addEventListener("click", () => showImageMenu(url, title));
          status.append(" ", open);
        }
        status.hidden = false; status.scrollIntoView({ block: "nearest" });
        if (error && png) showImageMenu(url, title, text);
      };
    }
    // A real link keeps the gesture and URL alive for mobile download managers.
    const link = el("a", `Скачать ${label}`, "file-download");
    link.href = url; link.download = file.name; link.prepend(icon("download"));
    link.addEventListener("click", async (event) => {
      if (busy || destroyed || !client.state.authenticated) { event.preventDefault(); return; }
      const report = begin();
      if (saveBlob) {
        event.preventDefault();
        try { await saveBlob(file, file.name); }
        catch { report("Не удалось скачать файл.", true, true); return; }
      }
      report("Проверьте «Загрузки» в браузере.", false, true);
    });
    actions.append(link);
    function copy() {
      if (busy || destroyed || !client.state.authenticated) return;
      const report = begin();
      const failed = () => report("Браузер не разрешил скопировать изображение.", true, true);
      if (!clipboardItem || !delivery?.clipboard?.write) { failed(); return; }
      try {
        const result = delivery.clipboard.write([new clipboardItem({ "image/png": file })]);
        Promise.resolve(result).then(() => report("Изображение скопировано. Вставьте его в сообщение."), failed);
      } catch { failed(); }
    }
    if (png) actions.append(button("copy", `Копировать ${label}`, copy));
    actions.append(button("share", `Поделиться ${label}`, () => shareFile(file, begin())), status);
    return { actions, copy };
  }
  function showImageMenu(url, title, reason = "") {
    const dialog = $("qr-menu");
    if (dialog.open || !previewUrls.includes(url)) return;
    $("qr-menu-title").textContent = title;
    $("qr-menu-reason").textContent = reason; $("qr-menu-reason").hidden = !reason;
    $("qr-menu-image").src = url;
    dialog.showModal();
  }
  function shareFile(file, notify) {
    if (busy || destroyed || !client.state.authenticated) return;
    const generation = client.generation;
    const probe = { share: Number(typeof delivery?.share === "function"), can_share: Number(typeof delivery?.canShare === "function"), file_ok: "unknown", active: Number(delivery?.userActivation?.isActive === true), type: file.type === "image/png" ? "png" : "zip" };
    try { if (probe.can_share) probe.file_ok = Number(delivery.canShare({ files: [file] })); } catch { probe.file_ok = "error"; }
    function report(outcome) {
      if (generation !== client.generation) return;
      const allowed = new Set(["started", "done", "AbortError", "NotAllowedError", "TypeError", "InvalidStateError", "DataError", "SHARE_UNAVAILABLE"]);
      const params = new URLSearchParams({ share_probe: "1", ...probe, outcome: allowed.has(outcome) ? outcome : "other" });
      // Only bounded capability flags reach the existing access log, never file data or identifiers.
      client.request(`state?${params}`, { notifyExpired: false }).catch(() => {});
    }
    function failed(error) {
      if (generation !== client.generation) return;
      report(error?.code ?? error?.name);
      if (error?.name === "AbortError") { notify("Отправка отменена."); return; }
      const reason = error?.code === "SHARE_UNAVAILABLE" ? "В этом браузере нет меню «Поделиться»." : "Браузер не открыл меню отправки.";
      notify(file.type === "image/png" ? reason : reason + " Скачайте ZIP и прикрепите его к сообщению.", true, true);
    }
    try {
      const result = sharePreparedFile(delivery, file);
      report("started");
      Promise.resolve(result).then(() => { report("done"); notify("Файл передан в меню отправки."); }, failed);
    }
    catch (error) { failed(error); }
  }
  function showFiles(keys, png, archive = null) {
    clearDelivery(); deliveryKeys = keys.map((key) => key.key_id);
    const title = keys.length === 1 ? `Квартира ${keys[0].apartment}, QR № ${keys[0].apartment_number}` : `Квартира ${keys[0].apartment}: ${keys.length} QR`;
    const image = el("img"); image.alt = title; const url = URL.createObjectURL(png); previewUrls.push(url); image.src = url;
    const controls = fileButtons(png, keys.length === 1 ? "QR" : "коллаж", url, title);
    const preview = el("button", null, "qr-preview"); preview.type = "button"; preview.title = "Копировать изображение"; preview.setAttribute("aria-label", "Копировать изображение QR"); preview.append(image); preview.addEventListener("click", controls.copy);
    $("batch-result").append(el("strong", title), preview, controls.actions);
    if (archive) {
      const archiveUrl = URL.createObjectURL(archive); previewUrls.push(archiveUrl);
      $("batch-result").append(fileButtons(archive, "ZIP", archiveUrl, title).actions);
    }
    $("batch-result").hidden = false; updateControls();
    $("batch-result").scrollIntoView({ block: "start" });
  }
  async function showKey(key) {
    const generation = client.generation;
    const file = await fileFor(`key/${encodeURIComponent(key.key_id)}/access.png`, `austria-key-${key.apartment.replaceAll("/", "-")}-${key.apartment_number}.png`);
    if (generation !== client.generation) throw new ApiError("SESSION_CHANGED");
    showFiles([key], file); message("");
  }
  async function loadHistory() {
    if (!client.state.authenticated) return;
    const sequence = ++historySequence;
    const params = new URLSearchParams();
    if ($("filter-apartment").value.trim()) params.set("apartment", $("filter-apartment").value.trim());
    if ($("filter-status").value) params.set("status", $("filter-status").value);
    const result = await client.request(`history?${params}`);
    if (sequence !== historySequence || !client.state.authenticated) return;
    if (!Array.isArray(result.keys)) throw new ApiError("INVALID_RESPONSE");
    $("history").replaceChildren(); $("history-empty").hidden = result.keys.length !== 0;
    const shownBatches = new Set();
    for (const key of result.keys) {
      if (typeof key.key_id !== "string" || typeof key.apartment !== "string" || !Number.isInteger(key.apartment_number) || !labels[key.status]) throw new ApiError("INVALID_RESPONSE");
      const row = el("tr"); row.dataset.ordinal = String(key.apartment_number);
      for (const text of [date(key.created_at), key.apartment, String(key.apartment_number), String(key.quantity)]) row.append(el("td", text));
      const state = el("td"); state.append(el("span", labels[key.status], `badge ${key.status}`)); row.append(state);
      if (key.status === "revoked" && key.revocation_reason === "activation_expired") {
        state.append(el("div", "Отозван автоматически: истёк срок активации", "key-status-note"));
      } else if (key.status === "pending" && Number.isSafeInteger(key.activation_deadline) && Number.isFinite(new Date(key.activation_deadline * 1000).getTime())) {
        state.append(el("div", `Активировать до ${diagnosticTime(key.activation_deadline)} МСК`, "key-status-note"));
      }
      const cell = el("td"), actions = el("div", null, "actions");
      if (key.download_available) {
        actions.append(iconButton("view", `Показать QR ${key.apartment} № ${key.apartment_number}`, () => run(() => showKey(key))));
        actions.append(iconButton("download", `Скачать QR ${key.apartment} № ${key.apartment_number}`, () => run(() => download(`key/${encodeURIComponent(key.key_id)}/access.png`, `austria-key-${key.apartment.replaceAll("/", "-")}-${key.apartment_number}.png`))));
        if (key.quantity > 1 && !shownBatches.has(key.batch_id)) {
          shownBatches.add(key.batch_id);
          actions.append(iconButton("share", `Показать пакет QR ${key.apartment} № ${key.apartment_number}`, () => run(() => showBatch(key.batch_id, key.apartment))));
        }
      }
      if (key.status !== "revoked") actions.append(iconButton("revoke", `Отозвать QR ${key.apartment} № ${key.apartment_number}`, async () => {
        if (busy || !await confirm("Отозвать доступ?", `Квартира ${key.apartment}, QR № ${key.apartment_number}.\nОтзыв нельзя отменить. Контроллер обычно получает его в течение 5 минут; без связи ранее активированный доступ может действовать до 24 часов после последней успешной синхронизации. Неиспользованный отозванный QR активировать нельзя.`, "Отозвать")) return;
        run(async () => { await client.request("revoke", { body: { key_id: key.key_id, apartment: key.apartment, apartment_number: key.apartment_number } }); if (deliveryKeys.includes(key.key_id)) clearDelivery(); message(`Доступ ${key.apartment}, QR № ${key.apartment_number} отозван.`); await loadHistory(); }, { mutation: true });
      }, true));
      if (!actions.children.length) actions.append(el("span", "—", "muted")); cell.append(actions); row.append(cell); appendLabeledRow("history", row);
    }
    updateControls();
  }
  async function issue() {
    const apartment = $("apartment").value.trim(), quantity = Number($("quantity").value);
    if (!/^[0-9]{1,5}(\/[0-9]{1,5})?$/.test(apartment)) throw new ApiError("INVALID_APARTMENT");
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw new ApiError("QUANTITY_1_TO_50");
    const rights = Object.fromEntries(Object.entries(issueRights).map(([name, box]) => [name, box.checked]));
    if (!rights.ble_wicket && !rights.ble_gate) throw new ApiError("BLUETOOTH_REQUIRED");
    message("Выдача QR…");
    clearDelivery();
    const result = await client.request("issue", { body: { apartment, quantity, ...rights } });
    if (result.quantity !== quantity || typeof result.batch_id !== "string") throw new ApiError("INVALID_RESPONSE");
    resetIssueRights();
    const names = { ble_wicket: "Bluetooth: калитка", ble_gate: "Bluetooth: шлагбаум", remote_open: "Камеры и открытие шлагбаума через интернет" };
    const granted = Object.keys(names).filter((name) => rights[name]).map((name) => names[name]);
    const denied = Object.keys(names).filter((name) => !rights[name]).map((name) => names[name]);
    const next = apartment === "0/9" ? "Для следующего выпуска 0/9 разрешён только Bluetooth: калитка." : "Для следующего выпуска включены все три права.";
    const expiry = ["0/1", "0/9"].includes(apartment) ? "Для этого номера срок активации не ограничен." : "На активацию есть 30 суток с момента выдачи. Если срок истечёт, получателю нужно повторно обратиться за новым QR.";
    const summary = `Выпущен пакет: квартира ${apartment}, QR: ${quantity}. Разрешено: ${granted.join("; ")}.${denied.length ? ` Запрещено: ${denied.join("; ")}.` : ""} ${next} ${expiry}`;
    $("issue-result").textContent = summary; $("issue-result").hidden = false;
    message("QR выпущены. Подготовка файлов…");
    try { await showBatch(result.batch_id, apartment, quantity); }
    catch (error) {
      if (error.code !== "SESSION_CHANGED" && client.state.authenticated) $("issue-result").textContent = `${summary} Не удалось подготовить файлы. QR уже выпущены: обновите историю и откройте пакет, не выпускайте его повторно.`;
      throw error;
    }
    await loadHistory();
  }
  async function showBatch(batchId, apartment, expectedQuantity = null) {
    message("Подготовка файлов…");
    const generation = client.generation;
    const history = await client.request(`history?apartment=${encodeURIComponent(apartment)}`);
    if (!Array.isArray(history.keys)) throw new ApiError("INVALID_RESPONSE");
    const keys = history.keys.filter((key) => key.batch_id === batchId && key.download_available && key.status !== "revoked").sort((a, b) => a.apartment_number - b.apartment_number);
    const quantity = keys.length;
    if (!quantity) throw new ApiError("DOWNLOAD_UNAVAILABLE");
    if ((expectedQuantity !== null && quantity !== expectedQuantity) || keys.some((key) => typeof key.key_id !== "string" || key.apartment !== apartment || !Number.isInteger(key.apartment_number))) throw new ApiError("INVALID_RESPONSE");
    const files = [];
    for (const key of keys) files.push(await fileFor(`key/${encodeURIComponent(key.key_id)}/access.png`, `austria-key-${apartment.replaceAll("/", "-")}-${key.apartment_number}.png`));
    const png = quantity === 1 ? files[0] : new File([await qrCollage(files, doc)], `austria-key-${apartment.replaceAll("/", "-")}-collage-${keys[0].apartment_number}-${keys[keys.length - 1].apartment_number}.png`, { type: "image/png" });
    const archive = quantity === 1 ? null : await fileFor(`batch/${encodeURIComponent(batchId)}/access.zip`, "austria-key-qr.zip");
    if (generation !== client.generation) throw new ApiError("SESSION_CHANGED");
    showFiles(keys, png, archive); message("QR готовы к отправке.");
  }
  async function loadAccounts() {
    if (!client.state.authenticated || client.state.principal.role !== "owner") return;
    const sequence = ++accountSequence, result = await client.request("accounts");
    if (sequence !== accountSequence || !client.state.authenticated || client.state.principal.role !== "owner") return;
    if (![result.principals, result.passkeys, result.requests].every(Array.isArray)) throw new ApiError("INVALID_RESPONSE");
    $("requests").replaceChildren(); $("principals").replaceChildren(); $("requests-empty").hidden = result.requests.length !== 0; $("principals-empty").hidden = result.principals.length !== 0;
    for (const request of result.requests) {
      const key = result.passkeys.find((item) => item.credential_id === request.credential_id);
      if (!key || !/^[a-f0-9]{64}$/.test(key.fingerprint)) throw new ApiError("INVALID_RESPONSE");
      const row = el("tr"); row.append(el("td", `№ ${request.number}\n${date(request.created_at)}`));
      const who = el("td"); who.append(el("strong", request.claimed_name), el("div", key.device_label, "muted")); row.append(who);
      row.append(el("td", key.fingerprint, "fingerprint"));
      const destination = el("select"); destination.setAttribute("aria-label", `Назначение запроса № ${request.number}`);
      const fresh = el("option", "Новый администратор"); fresh.value = ""; destination.append(fresh);
      for (const principal of result.principals.filter((item) => item.disabled_at == null)) { const option = el("option", `${principal.name}${principal.role === "owner" ? " (владелец)" : ""}`); option.value = principal.id; destination.append(option); }
      const target = el("td"); target.append(destination); row.append(target);
      const actions = el("div", null, "actions"), cell = el("td");
      for (const action of ["approve", "reject"]) actions.append(iconButton(action, `${action === "approve" ? "Одобрить" : "Отклонить"} запрос № ${request.number}`, async () => {
        if (busy) return;
        const principal = destination.value, name = destination.selectedOptions[0].textContent;
        const prompt = `Запрос № ${request.number}: ${request.claimed_name}\nУстройство: ${key.device_label}\nОтпечаток: ${key.fingerprint}\n${action === "approve" ? `Назначение: ${name}.\nСведения сверены с человеком по независимому каналу?` : "Этот Passkey не получит доступ."}`;
        if (!await confirm(action === "approve" ? "Одобрить Passkey?" : "Отклонить запрос?", prompt, action === "approve" ? "Одобрить" : "Отклонить", action !== "approve")) return;
        run(async () => { const body = { number: request.number, fingerprint: key.fingerprint }; if (action === "approve" && principal) body.principal_id = principal; await client.request(`accounts/${action}`, { body }); message(`Запрос № ${request.number} ${action === "approve" ? "одобрен" : "отклонён"}.`); await loadAccounts(); }, { mutation: true });
      }, action === "reject"));
      cell.append(actions); row.append(cell); appendLabeledRow("requests", row);
    }
    for (const principal of result.principals) {
      const block = el("div", null, `principal${principal.disabled_at != null ? " disabled" : ""}`), heading = el("div", null, "principal-heading");
      const title = el("div"); title.append(el("strong", principal.name), el("div", `${principal.role === "owner" ? "Владелец" : "Администратор"}${principal.disabled_at != null ? " · отключён" : ""}`, "muted")); heading.append(title);
      if (principal.role !== "owner" && principal.disabled_at == null) heading.append(iconButton("revoke", `Отключить администратора ${principal.name}`, async () => {
        if (busy || !await confirm("Отключить администратора?", `${principal.name}\nВсе его Passkey перестанут давать право входа.`, "Отключить")) return;
        run(async () => { await client.request("accounts/disable-admin", { body: { principal_id: principal.id } }); message("Администратор отключён."); await loadAccounts(); }, { mutation: true });
      }, true));
      block.append(heading);
      for (const key of result.passkeys.filter((item) => item.principal_id === principal.id)) {
        const row = el("div", null, "passkey-row"); row.append(el("div", `${key.device_label}${key.revoked_at != null ? " · отозван" : ""}`), el("div", key.fingerprint, "fingerprint"));
        if (key.revoked_at == null) row.append(iconButton("revoke", `Отозвать Passkey ${key.device_label}`, async () => {
          if (busy || !await confirm("Отозвать Passkey?", `${principal.name}\nУстройство: ${key.device_label}\nОтпечаток: ${key.fingerprint}\nЭтот Passkey перестанет давать право входа. Другие Passkey сохранятся.`, "Отозвать")) return;
          run(async () => { await client.request("accounts/revoke-passkey", { body: { credential_id: key.credential_id } }); message("Passkey отозван."); await loadAccounts(); }, { mutation: true });
        }, true));
        block.append(row);
      }
      $("principals").append(block);
    }
    updateControls();
  }
  function selectedController(id) {
    const item = controllers.find((controller) => controller.device_id === $(id).value);
    if (!item || client.state.principal?.role !== "owner") throw new ApiError("OWNER_REQUIRED");
    return item;
  }
  function controllerLabel(item) { return `${controllerRole(item)} · ${item.device_id} · ${item.gate_id} · ${item.target || "Модель не определена"}`; }
  function clearDiagnostics() {
    diagnosticsSequence++; diagnosticsDevice = null;
    if (!$("controller-diagnostics")) return;
    $("controller-diagnostics").hidden = true;
    $("controller-diagnostics-summary").replaceChildren(); $("controller-diagnostics-events").replaceChildren();
    $("controller-diagnostics-crashes").replaceChildren(); $("controller-crashes").hidden = true;
    $("controller-diagnostics-status").textContent = "";
  }
  function uptime(milliseconds) { const seconds = Math.floor(milliseconds / 1000); return `${Math.floor(seconds / 3600)} ч ${Math.floor(seconds % 3600 / 60)} мин ${seconds % 60} с`; }
  async function loadDiagnostics(deviceId) {
    if (client.state.principal?.role !== "owner" || !controllers.some((item) => item.device_id === deviceId)) return;
    const sequence = ++diagnosticsSequence; diagnosticsDevice = deviceId;
    $("controller-diagnostics").hidden = false; $("controller-diagnostics-title").textContent = `Диагностика · ${controllerRole(controllers.find((item) => item.device_id === deviceId))} · ${deviceId}`;
    $("controller-diagnostics-summary").replaceChildren(); $("controller-diagnostics-events").replaceChildren();
    $("controller-diagnostics-crashes").replaceChildren(); $("controller-crashes").hidden = true;
    $("controller-diagnostics-empty").hidden = true; $("controller-diagnostics-status").textContent = "Получение последнего снимка…";
    let data;
    try { data = controllerDiagnostics(await client.request(`api/controllers/diagnostics?device_id=${encodeURIComponent(deviceId)}`), deviceId); }
    catch (error) { if (sequence === diagnosticsSequence) $("controller-diagnostics-status").textContent = "Не удалось получить данные. Повторите обновление."; throw error; }
    if (sequence !== diagnosticsSequence || client.state.principal?.role !== "owner") return;
    if (!data.snapshot) { $("controller-diagnostics-status").textContent = "Диагностика ещё не поступала. Эта прошивка может не поддерживать её передачу."; return; }
    const s = data.snapshot, stale = (now ? now() : Date.now()) / 1000 - data.last_received > 120;
    $("controller-diagnostics-status").textContent = `${stale ? "Данные старше двух минут. Текущее состояние неизвестно. " : "Данные на момент последней передачи. "}Получено сервером: ${date(data.last_received)}.`;
    const lastHttps = data.events.filter((event) => event.boot_id === s.boot_id && ["activation", "registry", "identity"].includes(event.stage)).slice(-1)[0];
    const facts = [ ["Прошивка", s.firmware], ["Wi-Fi", s.wifi_connected ? "Подключён" : "Отключён"], ["Сигнал Wi-Fi", s.wifi_rssi === null ? "Нет данных" : `${s.wifi_rssi} dBm`], ["Последний запрос HTTPS", lastHttps ? `${diagnosticStages[lastHttps.stage]}: ${diagnosticCodes[lastHttps.code]} · после запуска ${uptime(lastHttps.uptime_ms)}` : "Нет данных"], ["Время подтверждено", s.trusted_time ? "Да" : "Нет"], ["Сохранённый доступ", `${s.registry_count} записей · ${s.registry_valid ? "проверен" : "не подтверждён"}`], ["Свободная память", `${s.free_heap} байт · минимум ${s.min_heap} байт`], ["После запуска", uptime(s.uptime_ms)], ["Запуск", s.boot_id], ["Событий не сохранено", String(s.dropped_events)] ];
    for (const [name, value] of facts) $("controller-diagnostics-summary").append(el("dt", name), el("dd", value));
    $("controller-diagnostics-summary").append(el("dt", "Причина перезапуска (код)"), el("dd", String(s.reset_reason)));
    $("controller-diagnostics-summary").append(el("dt", "Минимальный запас стека Bluetooth"), el("dd", s.nimble_stack_free == null ? "Нет данных" : `${s.nimble_stack_free} байт`));
    const lastConnect = data.events.filter((event) => event.boot_id === s.boot_id && event.stage === "ble" && event.code === "connected" && event.uptime_ms <= s.uptime_ms).slice(-1)[0];
    const bleFacts = [ ["Соединений Bluetooth", s.ble_peers ?? "Нет данных"], ["Объявление Bluetooth", s.ble_advertising === undefined ? "Нет данных" : s.ble_advertising ? "Включено" : "Выключено"], ["Возраст соединения Bluetooth", s.ble_connection_ms == null ? "Нет данных" : uptime(s.ble_connection_ms)], ["Без обмена данными Bluetooth", s.ble_idle_ms == null ? "Нет данных" : uptime(s.ble_idle_ms)], ["Последнее подключение Bluetooth", lastConnect ? `${uptime(s.uptime_ms - lastConnect.uptime_ms)} до снимка · после запуска ${uptime(lastConnect.uptime_ms)}` : "Нет события в сохранённой истории этого запуска"] ];
    for (const [name, value] of bleFacts) $("controller-diagnostics-summary").append(el("dt", name), el("dd", String(value)));
    $("controller-diagnostics-summary").append(el("dt", "Максимум соединений за запуск"), el("dd", String(s.ble_peers_peak ?? "Нет данных")));
    const count = (field) => s[field] === undefined ? "Нет данных" : String(s[field]);
    const recoveryFacts = [
      ["Обработка Bluetooth", s.ble_host_age_ms == null ? "Нет данных" : `${uptime(s.ble_host_age_ms)} до снимка · проверок ${count("ble_host_runs")} · ${s.ble_host_queued === undefined ? "состояние очереди неизвестно" : s.ble_host_queued ? "проверка в очереди" : "очередь свободна"}`],
      ["Обновления объявления Bluetooth", `${count("ble_adv_refreshes")} · ошибок ${count("ble_adv_refresh_failures")}${s.ble_adv_age_ms == null ? "" : ` · последнее ${uptime(s.ble_adv_age_ms)} до снимка`}`],
      ["Ошибки подключения Bluetooth", `${count("ble_connect_failures")} · последний код ${s.ble_last_connect_status ?? "Нет данных"}`],
      ["Последняя причина разрыва Bluetooth", s.ble_last_disconnect_reason ?? "Нет данных"],
      ["Восстановления Bluetooth", `зависаний ${count("ble_host_stalls")} · перезапусков ${count("ble_recovery_restarts")}`],
    ];
    if (Object.hasOwn(s, "ble_host_runs")) for (const [name, value] of recoveryFacts) $("controller-diagnostics-summary").append(el("dt", name), el("dd", String(value)));
    $("controller-diagnostics-summary").append(el("dt", "Bluetooth-адрес контроллера"), el("dd", s.ble_address ? s.ble_address.match(/../g).join(":").toUpperCase() : "Нет данных"));
    const legacyStructure = { ble_service_handle: 10, ble_command_handle: 12, ble_challenge_handle: 14, ble_result_handle: 16 };
    const structureReported = Object.keys(legacyStructure).every((field) => Object.hasOwn(s, field));
    const structureCompatible = structureReported && Object.entries(legacyStructure).every(([field, value]) => s[field] === value);
    $("controller-diagnostics-summary").append(el("dt", "Проверка структуры Bluetooth"), el("dd", !structureReported ? "Нет данных" : structureCompatible ? "Структура Bluetooth совместима" : "Структура Bluetooth отличается от прежней"));
    for (const event of data.events) {
      const row = el("tr");
      const result = `${diagnosticCodes[event.code]}${event.ble_reason === undefined ? "" : ` · код Bluetooth ${event.ble_reason}`}`;
      for (const value of [event.occurred_at === undefined ? "Неизвестно" : diagnosticTime(event.occurred_at), diagnosticTime(event.received_at), `${event.boot_id} · № ${event.seq}`, uptime(event.uptime_ms), diagnosticStages[event.stage], result, event.apartment ?? "—", event.http_status || "—", event.tls_error || "—", event.wifi_reason || "—"]) row.append(el("td", value));
      appendLabeledRow("controller-diagnostics-events", row);
    }
    $("controller-diagnostics-empty").hidden = data.events.length !== 0;
    const hex = (value) => `0x${value.toString(16).padStart(8, "0")}`;
    for (const crash of data.crashes) {
      const row = el("tr");
      const trace = crash.backtrace.map(hex).join(" · ") || "Нет данных";
      const flags = [crash.backtrace_corrupt ? "Повреждена" : "", crash.backtrace_continues ? "Неполная" : ""].filter(Boolean).join(" · ");
      for (const value of [date(crash.received_at), crash.firmware, crashReasons[crash.reason], String(crash.core), hex(crash.pc), `${trace}${flags ? ` (${flags})` : ""}`]) row.append(el("td", value));
      appendLabeledRow("controller-diagnostics-crashes", row);
    }
    $("controller-crashes").hidden = data.crashes.length === 0;
  }
  function updateFirmwareChoices() {
    const selected = controllers.find((item) => item.device_id === $("firmware-controller").value);
    $("controller-firmware-current").textContent = `Установлена: ${selected ? selected.version || "нет данных" : "контроллер не выбран"}`;
    $("controller-firmware").replaceChildren();
    const images = firmwareImages.filter((item) => compatibleFirmware(selected, item)).sort((a, b) => compareFirmwareVersions(b.version, a.version));
    for (const image of images) {
      const blocked = firmwareRegistryDowngrade(selected, image);
      const option = el("option", `${image.version} · ${image.sha256.slice(0, 8)}${blocked ? " · откат недоступен" : ""}`);
      option.value = image.sha256; option.disabled = blocked; $("controller-firmware").append(option);
    }
    const newest = images.find((image) => !firmwareRegistryDowngrade(selected, image));
    if (newest) $("controller-firmware").value = newest.sha256;
    else $("controller-firmware").selectedIndex = -1;
    updateControls();
  }
  async function loadControllers() {
    if (client.state.principal?.role !== "owner") return;
    const sequence = ++controllerSequence;
    const result = await client.request("api/controllers"), images = await client.request("api/controllers/firmware-list");
    if (sequence !== controllerSequence || client.state.principal?.role !== "owner") return;
    if (!Array.isArray(result.controllers) || !Array.isArray(images.firmware) ||
        result.controllers.some((item) => !/^[a-f0-9]{12}$/.test(item.device_id) || typeof item.gate_id !== "string" || (item.target != null && !["esp32", "esp32s3", "esp32s3-barrier"].includes(item.target))) ||
        images.firmware.some((item) => !/^[a-f0-9]{64}$/.test(item.sha256) || typeof item.version !== "string" || typeof item.target !== "string")) throw new ApiError("INVALID_RESPONSE");
    controllers = result.controllers; firmwareImages = images.firmware;
    $("controllers").replaceChildren(); $("controllers-empty").hidden = controllers.length > 0;
    const statuses = { pending: "Ожидает связи", accepted: "Принято контроллером", firmware_booting: "Проверка новой прошивки", firmware_confirmed: "Прошивка обновлена", firmware_failed: "Ошибка прошивки", wifi_confirmed: "Wi-Fi изменён", wifi_rolled_back: "Возврат к прежнему Wi-Fi", rebooting: "Перезапуск начат", reboot_confirmed: "Перезапуск подтверждён", superseded: "Отменено перезагрузкой", expired: "Срок истёк" };
    for (const item of controllers) {
      const row = el("tr");
      for (const value of [`${controllerRole(item)} · ${item.device_id}`, item.gate_id, item.target || "Не определена", item.version || "—", item.last_seen ? date(item.last_seen) : "Нет связи", statuses[item.management_status] || "Нет задания"]) row.append(el("td", value));
      const diagnostics = el("td"); diagnostics.append(iconButton("view", `Диагностика контроллера ${item.device_id}`, () => run(() => loadDiagnostics(item.device_id)))); row.append(diagnostics);
      const restart = el("td"); restart.append(iconButton("reboot", "Перезагрузить контроллер", () => run(() => rebootController(item.device_id), { mutation: true }))); row.append(restart);
      appendLabeledRow("controllers", row);
    }
    for (const id of ["wifi-controller", "firmware-controller"]) {
      const previous = $(id).value; $(id).replaceChildren();
      for (const item of controllers.filter((entry) => entry.target != null)) {
        const option = el("option", `${controllerRole(item)} · ${item.device_id}`);
        option.title = controllerLabel(item);
        option.value = item.device_id; $(id).append(option);
      }
      if (controllers.some((item) => item.device_id === previous)) $(id).value = previous;
    }
    updateFirmwareChoices();
  }
  async function rebootController(deviceId) {
    if (client.state.principal?.role !== "owner") throw new ApiError("OWNER_REQUIRED");
    const item = controllers.find((controller) => controller.device_id === deviceId);
    if (!item) throw new ApiError("CONTROLLER_NOT_REGISTERED");
    const generation = client.generation;
    if (!await confirm("Перезагрузить контроллер?", `${controllerLabel(item)}\nПосле получения задания контроллер перезапустится и будет временно недоступен. Ожидающие передачи изменения Wi-Fi и обновления прошивки будут отменены; история заданий сохранится. Уже переданную или выполняющуюся операцию перезагрузка не прервёт. Настройки Wi-Fi и ключи сохранятся. Эта команда не даёт сигнал открытия.`, "Перезагрузить", false)) return;
    if (client.generation !== generation || client.state.principal?.role !== "owner") throw new ApiError("SESSION_CHANGED");
    const result = await client.request("api/controllers/reboot", { body: { device_id: item.device_id, gate_id: item.gate_id } });
    if (result.device_id !== item.device_id || !["pending", "accepted", "rebooting"].includes(result.status) || !Number.isSafeInteger(result.sequence) || result.sequence < 1) throw new ApiError("INVALID_RESPONSE");
    const messages = { pending: "Перезагрузка поставлена в очередь. Это ещё не подтверждение перезапуска; обновите список, чтобы проверить результат.", accepted: "Задание перезагрузки уже принято контроллером. Обновите список, чтобы проверить результат.", rebooting: "Начало перезапуска подтверждено. Обновите список и дождитесь подтверждения завершения." };
    message(messages[result.status]);
    await loadControllers();
  }
  function updateOpeningTabs() {
    for (const object of ["barrier", "wicket"]) {
      const tab = $(`openings-${object}`); if (!tab) continue;
      tab.classList.toggle("selected", object === openingsObject);
      if (object === openingsObject) tab.setAttribute("aria-current", "page"); else tab.removeAttribute("aria-current");
    }
  }
  async function loadOpenings(more = false) {
    if (!client.state.authenticated || client.state.principal?.role !== "owner" || (more && openingsCursor === null)) return;
    const sequence = ++openingsSequence, cursor = more ? openingsCursor : null, object = openingsObject, apartment = openingsApartment;
    if (!more) { openingIds = new Set(); openingsCursor = null; $("openings").replaceChildren(); $("more-openings").hidden = true; }
    $("openings-empty").hidden = true; $("openings-status").textContent = "Загрузка…";
    let result;
    try { result = openingJournal(await client.request(`api/openings?limit=100&object=${object}${cursor === null ? "" : `&before_id=${cursor}`}${apartment ? `&apartment=${encodeURIComponent(apartment)}` : ""}`), object); }
    catch (error) { if (sequence !== openingsSequence || destroyed) return; $("openings-status").textContent = "Не удалось загрузить журнал. Повторите обновление."; throw error; }
    if (sequence !== openingsSequence || client.state.principal?.role !== "owner" || destroyed) return;
    if (result.entries.some((entry) => (cursor !== null && entry.id === cursor) || (apartment && entry.apartment !== apartment) || (entry.object !== undefined && entry.object !== object))) { $("openings-status").textContent = "Не удалось загрузить журнал. Повторите обновление."; throw new ApiError("INVALID_RESPONSE"); }
    for (const entry of result.entries) {
      if (openingIds.has(entry.id)) continue;
      openingIds.add(entry.id); const row = el("tr");
      for (const value of [entry.occurred_at === null ? "Неизвестно" : diagnosticTime(entry.occurred_at), entry.apartment ?? "—", entry.qr_number === null ? "—" : String(entry.qr_number), ({ ble: "Bluetooth", remote: "Удалённо" })[entry.method] ?? "Не указан"]) row.append(el("td", value));
      $("openings").append(row);
    }
    openingsCursor = result.next_before_id; $("more-openings").hidden = openingsCursor === null;
    $("openings-empty").hidden = openingIds.size !== 0; $("openings-status").textContent = "";
  }
  async function changeControllerWifi() {
    const item = selectedController("wifi-controller"), ssid = $("controller-ssid").value, password = $("controller-password").value;
    const passwordBytes = new TextEncoder().encode(password).length;
    if (!ssid || ssid.includes("\0") || password.includes("\0") || new TextEncoder().encode(ssid).length > 32 || (passwordBytes > 0 && (passwordBytes < 8 || passwordBytes > 63))) throw new ApiError("WIFI_INVALID");
    if (!await confirm("Изменить Wi-Fi?", `${controllerLabel(item)}\nНовая сеть: ${ssid}\nЕсли подключение не удастся, контроллер должен вернуться к прежней сети. Задание будет выполнено после связи с сервером.`, "Отправить задание", false)) return;
    try {
      await client.request("api/controllers/wifi", { body: { device_id: item.device_id, gate_id: item.gate_id, ssid, password } });
      message("Изменение Wi-Fi поставлено в очередь. Обновите список, чтобы проверить результат.");
    } finally { $("controller-password").value = ""; }
    await loadControllers();
  }
  async function changeControllerFirmware() {
    const item = selectedController("firmware-controller"), image = firmwareImages.find((entry) => entry.sha256 === $("controller-firmware").value && compatibleFirmware(item, entry));
    if (!image) throw new ApiError("FIRMWARE_TARGET_MISMATCH");
    if (firmwareRegistryDowngrade(item, image)) throw new ApiError("FIRMWARE_REGISTRY_DOWNGRADE");
    if (!await confirm("Обновить прошивку?", `${controllerLabel(item)}\nТекущая версия: ${item.version || "неизвестна"}\nНовая версия: ${image.version}\nМодель: ${image.target}\nВо время установки контроллер перезапустится и будет временно недоступен.`, "Отправить задание", false)) return;
    await client.request("api/controllers/firmware", { body: { device_id: item.device_id, gate_id: item.gate_id, sha256: image.sha256, version: image.version } });
    message("Обновление поставлено в очередь. Обновите список, чтобы проверить результат."); await loadControllers();
  }
  let rightsOpen = false;
  function selectView(name, rights = false) {
    if (name !== "controllers") clearDiagnostics();
    if (name !== "controllers" && $("controller-password")) $("controller-password").value = "";
    if (name !== "remote") remoteAdmin?.leave();
    const more = name === "accounts" || name === "controllers";
    rightsOpen = rights;
    const locked = name === "remote" && !client.remoteAllowed;
    if ($("passkey-prompt")) $("passkey-prompt").hidden = !locked;
    if ($("key-nav")) $("key-nav").hidden = client.state.principal?.role !== "owner" || !(rights || name === "keys");
    $("key-history")?.setAttribute("aria-pressed", String(!rights));
    $("key-rights")?.setAttribute("aria-pressed", String(rights));
    if ($("more-nav")) $("more-nav").hidden = !more;
    $("tab-more")?.setAttribute("aria-expanded", String(more));
    $("tab-more")?.classList.toggle("selected", more);
    for (const view of ["keys", "accounts", "controllers", "openings", "remote"]) {
      if (!$("tab-" + view)) continue;
      const selected = view === (rights ? "keys" : name);
      if ($(view + "-view")) $(view + "-view").hidden = view !== name || locked;
      $("tab-" + view).classList.toggle("selected", selected);
      if (selected) $("tab-" + view).setAttribute("aria-current", "page"); else $("tab-" + view).removeAttribute("aria-current");
    }
  }
  const remoteAdmin = mountRemoteAdmin?.({ doc, client, run, confirm, selectView, el, iconButton, download, errorText });
  $("key-history")?.addEventListener("click", () => selectView("keys"));
  $("tab-more")?.addEventListener("click", () => {
    if (client.state.principal?.role !== "owner" || busy) return;
    $("more-nav").hidden = !$("more-nav").hidden;
    $("tab-more").setAttribute("aria-expanded", String(!$("more-nav").hidden));
  });
  $("passkey-again")?.addEventListener("click", () => run(async () => {
    const rights = rightsOpen;
    await login();
    if (client.remoteAllowed) await remoteAdmin.open(rights && client.remoteManageAllowed ? "keys" : "sessions");
  }));
  $("login").addEventListener("click", () => run(login));
  $("auth-passkey").addEventListener("click", () => setAuthMode("passkey"));
  $("auth-password").addEventListener("click", () => setAuthMode("password"));
  $("password-account").addEventListener("change", () => { $("password").value = ""; updateControls(); });
  $("password-form").addEventListener("submit", (event) => { event.preventDefault(); run(passwordLogin); });
  $("show-register").addEventListener("click", showRegistration); $("extra-passkey").addEventListener("click", showRegistration);
  $("close-register").addEventListener("click", () => { $("register-panel").hidden = true; $("bootstrap").value = ""; });
  $("show-bootstrap").addEventListener("click", () => { $("bootstrap-label").hidden = !$("bootstrap-label").hidden; $("bootstrap").value = ""; });
  $("register-form").addEventListener("submit", (event) => { event.preventDefault(); run(register); });
  resetIssueRights();
  $("apartment").addEventListener("input", updateIssueRights);
  for (const box of Object.values(issueRights)) box.addEventListener("change", updateIssueRights);
  $("issue-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy) return;
    updateIssueRights();
    if (!issueRights.ble_wicket.checked && !issueRights.ble_gate.checked) {
      $("issue-activation-note").textContent = errorLabels.BLUETOOTH_REQUIRED;
      for (const box of [issueRights.ble_wicket, issueRights.ble_gate]) box.setAttribute("aria-invalid", "true");
      issueRights.ble_wicket.focus();
      return;
    }
    run(issue, { mutation: true });
  });
  $("filter-form").addEventListener("submit", (event) => { event.preventDefault(); run(loadHistory); });
  $("refresh-history").addEventListener("click", () => run(loadHistory)); $("refresh-accounts").addEventListener("click", () => run(loadAccounts));
  $("retry-session").addEventListener("click", () => run(() => connect()));
  $("tab-keys").addEventListener("click", () => selectView("keys"));
  $("tab-accounts").addEventListener("click", () => {
    if (client.state.principal?.role !== "owner") return;
    selectView("accounts"); run(loadAccounts);
  });
  $("tab-controllers")?.addEventListener("click", () => { if (client.state.principal?.role !== "owner") return; selectView("controllers"); run(loadControllers); });
  $("tab-openings")?.addEventListener("click", () => { if (client.state.principal?.role !== "owner" || busy) return; selectView("openings"); run(() => loadOpenings()); });
  for (const object of ["barrier", "wicket"]) $(`openings-${object}`)?.addEventListener("click", () => {
    if (client.state.principal?.role !== "owner" || destroyed || openingsObject === object) return;
    openingsObject = object; updateOpeningTabs();
    loadOpenings().catch((error) => { if (!destroyed) message(errorText(error), true); });
  });
  $("openings-filter-form")?.addEventListener("submit", (event) => {
    event.preventDefault();
    run(() => {
      if (client.state.principal?.role !== "owner") return;
      const apartment = $("openings-apartment").value.trim();
      if (apartment && !/^[0-9]{1,5}(?:\/[0-9]{1,5})?$/.test(apartment)) throw new ApiError("INVALID_APARTMENT");
      openingsApartment = apartment; $("openings-apartment").value = apartment;
      message("");
      return loadOpenings();
    });
  });
  $("refresh-openings")?.addEventListener("click", () => run(() => loadOpenings()));
  $("more-openings")?.addEventListener("click", () => run(() => loadOpenings(true)));
  $("refresh-controllers")?.addEventListener("click", () => run(loadControllers));
  $("refresh-diagnostics")?.addEventListener("click", () => { if (diagnosticsDevice) run(() => loadDiagnostics(diagnosticsDevice)); });
  $("firmware-controller")?.addEventListener("change", updateFirmwareChoices);
  $("controller-firmware")?.addEventListener("change", updateControls);
  $("controller-wifi-form")?.addEventListener("submit", (event) => { event.preventDefault(); run(changeControllerWifi, { mutation: true }); });
  $("controller-firmware-form")?.addEventListener("submit", (event) => { event.preventDefault(); run(changeControllerFirmware, { mutation: true }); });
  $("logout").addEventListener("click", () => run(async () => {
    try { await client.request("logout", { body: {} }); }
    finally { client.clear(); resetPrivate(); message("Вы вышли из панели."); await connect(false); }
  }));
  return { start: () => run(() => connect()), destroy: () => { destroyed = true; client.clear(); resetPrivate(); }, getState: () => client.state };
}
