export function mountRemoteAdmin({ doc, client, run, confirm, selectView, el, iconButton, download }) {
  const nav = doc.querySelector("#admin-view nav");
  if (!nav) return null;
  const tab = el("button", "Удалённый доступ"); tab.id = "tab-remote"; tab.hidden = true; nav.append(tab);
  const view = el("div"); view.id = "remote-view"; view.hidden = true;
  doc.getElementById("admin-view").append(view);
  let epoch = 0, offset = 0, keyPage = 0, currentPanel = "keys", keyRows = [];
  const chosen = new Set(); let selectionRevision = 0;
  const form = el("form", null, "form-grid remote-filters"), fields = {};
  for (const [name, title, type] of [["apartment_id", "Квартира", "text"], ["key_id", "QR", "select"], ["action", "Событие", "select"], ["since", "С", "datetime-local"], ["until", "По", "datetime-local"]]) {
    const label = el("label", title), input = el(type === "select" ? "select" : "input"); input.name = name; if (type !== "select") input.type = type; fields[name] = input; label.append(input); form.append(label);
  }
  const apply = el("button", "Применить"); apply.type = "submit"; form.append(apply);
  const actions = el("div", null, "actions remote-refresh");
  const keys = el("tbody"), sessions = el("tbody"), events = el("tbody"), statistics = el("div", null, "remote-stats"), limitSummary = el("p");
  function section(title, body) { const section = el("section"); section.append(el("h2", title), body); view.append(section); return section; }
  function table(headers, body) { const wrap = el("div", null, "table-wrap"), table = el("table"), head = el("thead"), row = el("tr"); headers.forEach((title) => row.append(el("th", title))); head.append(row); table.append(head, body); wrap.append(table); return wrap; }
  const panelNav = el("nav", null, "tabs remote-tabs"); panelNav.setAttribute("aria-label", "Раздел удалённого доступа"); const filters = el("details", null, "remote-options"), filterTitle = el("summary", "Фильтры");
  filters.open = !globalThis.matchMedia?.("(max-width: 800px)").matches;
  filters.append(filterTitle, form);
  view.append(panelNav, filters);
  const keyTable = table(["", "Квартира / QR", "Шлагбаум удалённо", "Bluetooth: шлагбаум", "Bluetooth: калитка", "Просмотр"], keys);
  const keySection = section("Разрешения ключей", keyTable);
  keySection.className = "remote-rights";
  const sessionSection = section("Смотрят сейчас", table(["Квартира", "QR №", "Начало", "Действие"], sessions));
  const statsSection = section("Статистика", statistics);
  const limitForm = el("form", null, "form-grid"), limitInputs = {};
  const scopeLabel = el("label", "Область"), scope = el("select");
  for (const [value, title] of [["global", "Общие"], ["key", "Ключ"], ["apartment", "Квартира"]]) { const option = el("option", title); option.value = value; scope.append(option); }
  scopeLabel.append(scope); limitForm.append(scopeLabel);
  const scopeIdLabel = el("label", "QR / квартира"), scopeId = el("select"); scopeIdLabel.append(scopeId); limitForm.append(scopeIdLabel);
  for (const [name, title, maximum] of [["key_limit", "Секунд на ключ в сутки", 1200], ["apartment_limit", "Секунд на квартиру в сутки", 3600], ["session_seconds", "Длительность сеанса, секунд", 600]]) {
    const label = el("label", title), input = el("input"); input.type = "number"; input.min = "1"; input.max = String(maximum); input.required = true; input.step = "1"; limitInputs[name] = input; label.append(input); limitForm.append(label);
  }
  const saveLimits = el("button", "Сохранить лимиты"); saveLimits.type = "submit"; limitForm.append(saveLimits);
  const limitSection = el("div"); limitSection.append(limitSummary, limitForm); const limitBand = section("Лимиты", limitSection);
  const journalSection = section("Журнал", table(["Время", "Квартира", "QR №", "Событие", "Результат"], events));
  journalSection.className = "remote-journal";
  sessionSection.className = "remote-sessions";
  const eventLabels = { connection: "Подключение", "connection.bytes": "Передача данных", "view.first_frame": "Первый кадр", "view.start": "Начало просмотра", "view.end": "Завершение просмотра", "admin.permissions": "Изменение разрешений", "admin.csv_export": "Экспорт журнала", "admin.terminate": "Завершение администратором", "admin.limits": "Изменение лимитов", "command.authorized": "Открытие разрешено", "command.denied": "Отказ открытия", "view.denied": "Отказ просмотра" };
  const outcomeLabels = { ok: "Успешно", success: "Успешно", allowed: "Разрешено", authorized: "Разрешено", denied: "Отказано", error: "Ошибка", timeout: "Время ожидания истекло", terminated: "Завершено", expired: "Срок истёк", limit_exceeded: "Лимит исчерпан", rate_limited: "Слишком много запросов", revoked: "Ключ отозван", offline: "Нет связи", forbidden: "Нет разрешения", completed: "Завершено" };
  Object.assign(eventLabels, { "view.camera": "Смена камеры", "connection.authorized": "Подключение разрешено", "command.remote_open": "Удалённое открытие" });
  Object.assign(outcomeLabels, { opened: "Открыто", failed: "Не удалось открыть", closed: "Просмотр закрыт", reconnect: "Повторное подключение", admin: "Завершено администратором", deadline: "Время просмотра истекло", permission: "Разрешение отозвано", limit: "Лимит исчерпан" });
  for (const [value, title] of [["", "Все события"], ...Object.entries(eventLabels)]) { const option = el("option", title); option.value = value; fields.action.append(option); }
  const panels = { keys: keySection, sessions: sessionSection, stats: statsSection, limits: limitBand, journal: journalSection }, panelButtons = {};
  const bulk = el("div", null, "actions remote-bulk"), selectedCount = el("strong");
  const operation = el("select"), applyBulk = el("button", "Применить к выбранным");
  operation.setAttribute("aria-label", "Действие с выбранными QR");
  applyBulk.type = "button";
  bulk.hidden = true; bulk.append(selectedCount, operation, applyBulk);
  const selectAllLabel = el("label", null, "checkbox-label"), selectAll = el("input");
  selectAll.type = "checkbox"; selectAll.setAttribute("aria-label", "Выделить всё");
  selectAllLabel.title = "Все доступные QR по текущему фильтру на всех страницах";
  selectAllLabel.append(selectAll, el("span", "Выделить всё"));
  keys.parentNode.children[0].children[0].children[0].append(selectAllLabel);
  function resetSelection() {
    selectionRevision++; chosen.clear();
    for (const item of keyRows) item.check.checked = false;
    bulk.hidden = true; selectAll.checked = selectAll.indeterminate = false;
    operation.value = ""; applyBulk.disabled = true;
  }
  function matchingKeys() {
    const apartment = search.value.trim(), qr = qrFilter.value.trim();
    return keyRows.filter(({ key }) => {
      const address = String(key.apartment);
      if (apartment && address !== apartment && address.split("/")[0] !== apartment) return false;
      if (qr && String(key.apartment_number) !== qr) return false;
      if (!permissionFilter.value) return true;
      if (permissionFilter.value === "revoked") return key.status === "revoked";
      return key.status !== "revoked" && key[permissionFilter.value] === true;
    });
  }
  function updateSelection() {
    const available = matchingKeys().filter(({ key }) => key.status !== "revoked");
    bulk.hidden = !chosen.size || currentPanel !== "keys" || !client.remoteManageAllowed;
    selectedCount.textContent = `Выбрано: ${chosen.size}${chosen.size > 500 ? ". Не более 500 за одно действие. Уточните фильтр." : ""}`;
    selectAll.disabled = !available.length;
    selectAll.checked = available.length > 0 && available.every(({ key }) => chosen.has(key.key_id));
    selectAll.indeterminate = chosen.size > 0 && !selectAll.checked;
    applyBulk.disabled = !chosen.size || chosen.size > 500 || !operation.value;
  }
  selectAll.addEventListener("change", () => { selectionRevision++; for (const { key, check } of matchingKeys()) if (key.status !== "revoked") { check.checked = selectAll.checked; selectAll.checked ? chosen.add(key.key_id) : chosen.delete(key.key_id); } updateSelection(); });
  function showPanel(name) {
    currentPanel = !client.remoteManageAllowed && ["keys", "stats", "limits"].includes(name) ? "sessions" : name;
    resetSelection();
    for (const [id, panel] of Object.entries(panels)) { panel.hidden = id !== currentPanel; panelButtons[id].hidden = !client.remoteManageAllowed && ["keys", "stats", "limits"].includes(id); panelButtons[id].setAttribute("aria-pressed", String(id === currentPanel)); }
    fields.action.parentNode.hidden = currentPanel !== "journal";
    fields.key_id.parentNode.hidden = !client.remoteManageAllowed;
    filters.hidden = !["stats", "journal"].includes(currentPanel);
    const activeFilters = Object.entries(fields).filter(([, input]) => !input.parentNode.hidden && input.value);
    filterTitle.textContent = activeFilters.length ? `Фильтры: ${activeFilters.length}` : "Фильтры";
    exportButton.hidden = currentPanel !== "journal" || !client.remoteManageAllowed;
    paging.hidden = currentPanel !== "journal";
  }
  for (const [name, title] of [["keys", "Права"], ["sessions", "Смотрят сейчас"], ["stats", "Статистика"], ["limits", "Лимиты"], ["journal", "Журнал"]]) { const button = el("button", title); button.type = "button"; button.addEventListener("click", () => showPanel(name)); panelButtons[name] = button; panelNav.append(button); }
  panelNav.append(actions);
  const keyTools = el("div", null, "actions remote-key-tools"), search = el("input"), qrFilter = el("input"), permissionFilter = el("select");
  search.type = "search"; search.placeholder = "Квартира"; search.setAttribute("aria-label", "Поиск по квартире");
  qrFilter.inputMode = "numeric"; qrFilter.placeholder = "№ QR"; qrFilter.setAttribute("aria-label", "Номер QR");
  for (const [value, title] of [["", "Все разрешения"], ["remote_open", "Удалённое открытие разрешено"], ["ble_gate", "Bluetooth шлагбаума разрешён"], ["ble_wicket", "Bluetooth калитки разрешён"], ["revoked", "Отозванные"]]) { const option = el("option", title); option.value = value; permissionFilter.append(option); }
  permissionFilter.setAttribute("aria-label", "Фильтр разрешений");
  const keyPrevious = el("button", "←"), keyNext = el("button", "→"), keyCount = el("span"); keyCount.setAttribute("aria-live", "polite"); keyPrevious.type = keyNext.type = "button"; keyPrevious.title = "Предыдущая страница прав"; keyNext.title = "Следующая страница прав"; keyPrevious.setAttribute("aria-label", keyPrevious.title); keyNext.setAttribute("aria-label", keyNext.title); keyPrevious.addEventListener("click", () => { keyPage--; renderKeyPage(); }); keyNext.addEventListener("click", () => { keyPage++; renderKeyPage(); });
  keyTools.append(search, qrFilter, permissionFilter, keyPrevious, keyCount, keyNext);
  keySection.replaceChildren(keySection.children[0], keyTools, bulk, keyTable);
  function renderKeyPage() {
    const matching = matchingKeys();
    keyPage = Math.max(0, Math.min(keyPage, Math.max(0, Math.ceil(matching.length / 20) - 1)));
    keyTable.scrollTop = 0;
    keys.replaceChildren(...matching.slice(keyPage * 20, keyPage * 20 + 20).map(({ row }) => row));
    if (!matching.length) line(keys, ["Ничего не найдено", "", "", "", "", ""]);
    keyPrevious.disabled = keyPage === 0; keyNext.disabled = (keyPage + 1) * 20 >= matching.length; keyCount.textContent = `${matching.length ? keyPage * 20 + 1 : 0}–${Math.min((keyPage + 1) * 20, matching.length)} из ${matching.length}`;
    updateSelection();
  }
  function filterKeys() { keyPage = 0; resetSelection(); renderKeyPage(); }
  search.addEventListener("input", filterKeys); qrFilter.addEventListener("input", filterKeys);
  permissionFilter.addEventListener("change", filterKeys);
  function query(extra = {}) {
    const result = new URLSearchParams(extra);
    for (const [name, input] of Object.entries(fields)) if (input.value) result.set(name, ["since", "until"].includes(name) ? String(Math.floor(new Date(input.value).getTime() / 1000)) : input.value.trim());
    return result;
  }
  function subset(names) { const all = query(); for (const key of [...all.keys()]) if (!names.includes(key)) all.delete(key); return all; }
  function time(value) { return value ? new Date(value * 1000).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }) : "—"; }
  const number = (value) => Number(value).toLocaleString("ru-RU", { useGrouping: true, maximumFractionDigits: 2 });
  function duration(value) { let seconds = Math.max(0, Math.floor(Number(value) || 0)); const hours = Math.floor(seconds / 3600); seconds %= 3600; const minutes = Math.floor(seconds / 60); seconds %= 60; return [hours ? `${number(hours)} ч` : "", minutes ? `${minutes} мин` : "", seconds || (!hours && !minutes) ? `${seconds} с` : ""].filter(Boolean).join(" "); }
  function traffic(value) { let amount = Math.max(0, Number(value) || 0), unit = 0; const units = ["Б", "КБ", "МБ", "ГБ"]; while (amount >= 1000 && unit < units.length - 1) { amount /= 1000; unit++; } return `${number(amount)} ${units[unit]}`; }
  function line(body, values) { const row = el("tr"); values.forEach((value) => row.append(el("td", value))); body.append(row); return row; }
  function keyViewLimits(cell, key, current) {
    const identity = `${key.apartment}, QR № ${key.apartment_number}`;
    const editor = el("form", null, "key-view-editor"), summary = el("span", "", "key-view-summary"); editor.hidden = true;
    const secondsLabel = el("label", "Таймер, с"), seconds = el("input");
    seconds.type = "number"; seconds.name = `remote-session-${key.key_id}`; seconds.min = "1"; seconds.max = "600"; seconds.step = "1"; seconds.required = true;
    seconds.setAttribute("aria-label", `Таймер просмотра: ${identity}`); secondsLabel.append(seconds);
    const unlimitedLabel = el("label", null, "checkbox-label"), unlimited = el("input"); unlimited.type = "checkbox"; unlimited.name = `remote-unlimited-${key.key_id}`;
    unlimited.setAttribute("aria-label", `Безлимитный просмотр: ${identity}`); unlimitedLabel.append(unlimited, el("span", "Безлимитный просмотр"));
    let ready = false;
    const available = () => current === epoch && currentPanel === "keys" && client.remoteManageAllowed && key.status !== "revoked";
    const path = "api/remote/limits?" + new URLSearchParams({ key_id: key.key_id, apartment_id: key.apartment });
    async function read() {
      const limits = await client.request(path), duration = limits.session_seconds ?? 60;
      if (!available()) return false;
      if (!Number.isInteger(duration) || duration < 1 || duration > 600 || (limits.unlimited != null && typeof limits.unlimited !== "boolean")) throw new Error("INVALID_LIMITS_RESPONSE");
      seconds.value = String(duration); unlimited.checked = limits.unlimited === true; seconds.disabled = unlimited.checked;
      seconds.setCustomValidity(""); summary.textContent = unlimited.checked ? "Безлимитный просмотр" : `${duration} с`; ready = true; return true;
    }
    const edit = iconButton("view", `Настроить просмотр: ${identity}`, () => run(async () => {
      if (!available()) return;
      ready = false;
      if (await read()) { editor.hidden = false; edit.hidden = true; seconds.focus?.(); }
    })); edit.disabled = key.status === "revoked";
    const save = iconButton("approve", `Сохранить таймер: ${identity}`, () => {}); save.type = "submit";
    const cancel = iconButton("reject", `Отменить таймер: ${identity}`, () => { ready = false; editor.hidden = true; edit.hidden = false; });
    const commands = el("div", null, "actions"); commands.append(save, cancel); editor.append(secondsLabel, unlimitedLabel, commands); cell.append(edit, summary, editor);
    seconds.addEventListener("input", () => seconds.setCustomValidity(""));
    unlimited.addEventListener("change", () => { seconds.disabled = unlimited.checked; if (!unlimited.checked) seconds.value = "60"; seconds.setCustomValidity(""); });
    editor.addEventListener("submit", (event) => { event.preventDefault(); run(async () => {
      if (!available() || !ready) return;
      const duration = Number(seconds.value);
      if (!unlimited.checked && (!seconds.value.trim() || !Number.isInteger(duration) || duration < 1 || duration > 600)) {
        seconds.setCustomValidity("Укажите целое число от 1 до 600 секунд."); seconds.reportValidity(); return;
      }
      seconds.setCustomValidity("");
      const limits = unlimited.checked ? { unlimited: true } : { session_seconds: duration, unlimited: false };
      const description = `${key.apartment}, QR № ${key.apartment_number}: ${unlimited.checked ? "безлимитный просмотр" : `сеанс ${duration} с`}. Разрешения ключа не изменятся.`;
      if (!await confirm("Изменить просмотр ключа?", description, "Сохранить", false) || !available()) return;
      await client.request("api/remote/limits", { body: { scope: "key", scope_id: key.key_id, limits } });
      if (await read()) { editor.hidden = true; edit.hidden = false; }
    }, { mutation: true }); });
  }
  async function load() {
    if (!client.remoteAllowed) return;
    const current = ++epoch;
    const manage = client.remoteManageAllowed;
    showPanel(currentPanel);
    const [result, active, journal, stats, limits] = await Promise.all([
      manage ? client.request("api/remote/keys?") : { keys: [] },
      client.request("api/remote/sessions"),
      client.request("api/remote/events?" + query({ limit: "21", offset: String(offset) })),
      manage ? client.request("api/remote/stats?" + subset(["key_id", "apartment_id", "since", "until"])) : {},
      manage ? client.request("api/remote/limits?" + limitQuery()) : null,
    ]);
    if (current !== epoch || !client.remoteAllowed) return;
    resetSelection(); keyRows = []; keys.replaceChildren(); sessions.replaceChildren(); events.replaceChildren(); statistics.replaceChildren();
    if (manage) { const selectedKey = fields.key_id.value; fields.key_id.replaceChildren(); const all = el("option", "Все QR"); all.value = ""; fields.key_id.append(all); for (const key of result.keys) { const option = el("option", `${key.apartment}, QR № ${key.apartment_number}`); option.value = key.key_id; fields.key_id.append(option); } fields.key_id.value = result.keys.some((key) => key.key_id === selectedKey) ? selectedKey : ""; }
    for (const key of result.keys) {
      if (key.revoked) key.status = "revoked";
      const row = line(keys, ["", `${key.apartment} / QR № ${key.apartment_number}${key.status === "revoked" ? " (отозван)" : ""}`, "", "", "", ""]), check = el("input"); check.type = "checkbox"; check.disabled = key.status === "revoked"; check.setAttribute("aria-label", `Выбрать: ${key.apartment}, QR № ${key.apartment_number}`);
      check.addEventListener("change", () => { selectionRevision++; check.checked ? chosen.add(key.key_id) : chosen.delete(key.key_id); updateSelection(); }); row.children[0].append(check); keyRows.push({ key, row, check });
      for (const [index, permission, title] of [[2, "remote_open", "Удалённое открытие шлагбаума"], [3, "ble_gate", "Bluetooth: шлагбаум"], [4, "ble_wicket", "Bluetooth: калитка"]]) {
        const toggle = el("input"); toggle.type = "checkbox"; toggle.checked = key[permission] === true; toggle.disabled = key.status === "revoked"; toggle.setAttribute("aria-label", `${title}: ${key.apartment}, QR № ${key.apartment_number}`);
        toggle.addEventListener("change", () => run(async () => {
          const enabled = toggle.checked;
          toggle.checked = !enabled;
          if (!client.remoteManageAllowed || key.status === "revoked" || current !== epoch) return;
          const feature = permission === "remote_open" ? "просмотр и удалённое открытие шлагбаума" : title;
          const description = `${key.apartment}, QR № ${key.apartment_number}: ${enabled ? "разрешить" : "запретить"} ${feature}.`;
          if (!await confirm("Изменить разрешение?", description, "Сохранить", !enabled) || current !== epoch) return;
          await client.request("api/remote/permissions", { body: { key_ids: [key.key_id], [permission]: enabled } });
          await load();
        }, { mutation: true }));
        row.children[index].append(toggle);
      }
      keyViewLimits(row.children[5], key, current);
    }
    renderKeyPage();
    if (manage) fillScope(scopeId.value);
    for (const session of active.sessions) {
      const row = line(sessions, [session.apartment_id, session.qr_number == null ? "Неизвестен" : `№ ${session.qr_number}`, time(session.started_at), ""]);
      if (manage) row.lastChild.append(iconButton("reject", "Завершить сеанс", () => run(async () => { if (!client.remoteManageAllowed || !await confirm("Завершить сеанс?", `${session.apartment_id}, QR № ${session.qr_number ?? "—"}`, "Завершить")) return; await client.request("api/remote/terminate", { body: { session_id: session.session_id } }); await load(); }, { mutation: true }), true));
    }
    events.parentNode.parentNode.scrollTop = 0;
    for (const event of journal.events.slice(0, 20)) line(events, [time(event.at), event.apartment_id || "—", event.qr_number == null ? "Неизвестен" : `№ ${event.qr_number}`, eventLabels[event.action] || "Другое событие", event.outcome ? outcomeLabels[event.outcome] || "Другой результат" : "—"]);
    const labels = { connections: "Подключения", first_frames: "Первые кадры", views: "Просмотры", commands: "Команды открытия", events: "События", active_sessions: "Текущие просмотры", denials: "Отказы", view_seconds: "Время просмотра", bytes_sent: "Трафик" };
    for (const [name, value] of Object.entries(stats)) if (typeof value === "number") statistics.append(el("p", `${labels[name] || "Другой показатель"}: ${name === "bytes_sent" ? traffic(value) : name === "view_seconds" ? duration(value) : number(value)}`));
    if (limits) renderLimits(limits);
    if (!active.sessions.length) line(sessions, ["Нет активных просмотров", "", "", ""]);
    if (!journal.events.length) line(events, ["Нет событий", "", "", "", ""]);
    previous.disabled = offset === 0; next.disabled = journal.events.length <= 20;
    pageRange.textContent = journal.events.length ? `${offset + 1}–${offset + Math.min(journal.events.length, 20)}` : "0";
    showPanel(currentPanel);
  }
  const exportButton = iconButton("download", "Скачать журнал CSV", () => run(() => client.remoteManageAllowed ? download("api/remote/export.csv?" + query(), "remote-events.csv") : undefined));
  actions.append(iconButton("reboot", "Обновить", () => run(load)), exportButton);
  const paging = el("div", null, "actions"), previous = el("button", "Предыдущие"), next = el("button", "Следующие");
  previous.type = next.type = "button"; previous.disabled = true;
  const pageRange = el("span");
  paging.className = "actions remote-paging";
  previous.addEventListener("click", () => run(async () => { offset = Math.max(0, offset - 20); await load(); }));
  next.addEventListener("click", () => run(async () => { offset += 20; await load(); }));
  paging.append(previous, pageRange, next); journalSection.replaceChildren(journalSection.children[0], paging, journalSection.children[1]);
  const operations = [
    ["Разрешить просмотр и открытие шлагбаума", { remote_open: true }],
    ["Снять удалённый доступ", { remote_open: false }],
    ["Разрешить Bluetooth шлагбаума", { ble_gate: true }],
    ["Запретить Bluetooth шлагбаума", { ble_gate: false }],
    ["Разрешить Bluetooth калитки", { ble_wicket: true }],
    ["Запретить Bluetooth калитки", { ble_wicket: false }],
  ];
  const placeholder = el("option", "Выберите действие"); placeholder.value = ""; operation.append(placeholder);
  for (const [title] of operations) { const option = el("option", title); option.value = title; operation.append(option); }
  operation.addEventListener("change", updateSelection);
  applyBulk.addEventListener("click", () => run(async () => {
    if (!client.remoteManageAllowed || currentPanel !== "keys" || !chosen.size || chosen.size > 500) return;
    const command = operations.find(([title]) => title === operation.value);
    if (!command) return;
    const [title, changes] = command, keyIds = [...chosen], revision = selectionRevision;
    const detail = changes.remote_open === false ? " Просмотр и удалённое открытие будут запрещены." : "";
    if (!await confirm(title + "?", `Выбрано QR: ${keyIds.length}.${detail}`, "Сохранить") ||
        !client.remoteManageAllowed || currentPanel !== "keys" || revision !== selectionRevision) return;
    await client.request("api/remote/permissions", { body: { key_ids: keyIds, ...changes } });
    await load();
  }, { mutation: true }));
  form.addEventListener("submit", (event) => {
    event.preventDefault(); offset = 0;
    if (globalThis.matchMedia?.("(max-width: 800px)").matches) filters.open = false;
    run(load);
  });
  function limitQuery() {
    const query = new URLSearchParams();
    if (scope.value === "key" && scopeId.value) {
      query.set("key_id", scopeId.value);
      const key = keyRows.find(({ key }) => key.key_id === scopeId.value)?.key;
      if (key) query.set("apartment_id", key.apartment);
    }
    if (scope.value === "apartment" && scopeId.value) query.set("apartment_id", scopeId.value);
    return query;
  }
  function renderLimits(limits) {
    limitSummary.textContent = `Ключ: ${duration(limits.key_seconds)} из ${duration(limits.key_limit)}; квартира: ${duration(limits.apartment_seconds)} из ${duration(limits.apartment_limit)}; сеанс: ${duration(limits.session_seconds)}`;
    for (const [name, input] of Object.entries(limitInputs)) input.value = limits[name];
    saveLimits.disabled = scope.value !== "global" && !scopeId.value;
  }
  function refreshLimits() {
    saveLimits.disabled = true;
    limitSummary.textContent = "";
    if (scope.value !== "global" && !scopeId.value) return;
    run(async () => renderLimits(await client.request("api/remote/limits?" + limitQuery())));
  }
  function fillScope(selected = "") {
    scopeId.required = scope.value !== "global";
    scopeId.disabled = scopeIdLabel.hidden = !scopeId.required;
    scopeId.replaceChildren();
    if (scopeId.required) {
      const empty = el("option", scope.value === "key" ? "Выберите QR" : "Выберите квартиру");
      empty.value = ""; scopeId.append(empty);
      const values = scope.value === "key"
        ? keyRows.map(({ key }) => [key.key_id, `${key.apartment}, QR № ${key.apartment_number}`])
        : [...new Set(keyRows.map(({ key }) => key.apartment))].map((apartment) => [apartment, apartment]);
      for (const [value, title] of values) { const option = el("option", title); option.value = value; scopeId.append(option); }
    }
    scopeId.value = selected;
    limitInputs.key_limit.parentNode.hidden = scope.value === "apartment";
    limitInputs.apartment_limit.parentNode.hidden = scope.value === "key";
  }
  scope.addEventListener("change", () => { fillScope(); refreshLimits(); });
  scopeId.addEventListener("change", refreshLimits);
  scopeId.disabled = scopeIdLabel.hidden = true;
  limitForm.addEventListener("submit", (event) => { event.preventDefault(); run(async () => {
    if (!client.remoteManageAllowed || saveLimits.disabled) return;
    const limits = Object.fromEntries(Object.entries(limitInputs).map(([name, input]) => [name, Number(input.value)]));
    if (scope.value === "key") delete limits.apartment_limit;
    if (scope.value === "apartment") delete limits.key_limit;
    if (scope.value !== "global" && !scopeId.value) return;
    if (!await confirm("Сохранить лимиты?", `Область: ${scope.selectedOptions[0].textContent} ${scopeId.selectedOptions[0]?.textContent || ""}`, "Сохранить", false)) return;
    await client.request("api/remote/limits", { body: { scope: scope.value, scope_id: scopeId.value.trim(), limits } }); await load();
  }, { mutation: true }); });
  tab.addEventListener("click", () => { if (!client.remoteAllowed) return; selectView("remote"); run(load); });
  return { clear() {
    epoch++; offset = 0; keyPage = 0; currentPanel = "keys"; resetSelection(); keyRows = [];
    search.value = qrFilter.value = permissionFilter.value = "";
    keys.replaceChildren(); sessions.replaceChildren(); events.replaceChildren(); statistics.replaceChildren();
    fields.key_id.replaceChildren(); limitSummary.textContent = ""; keyCount.textContent = pageRange.textContent = "";
    form.reset(); limitForm.reset(); scope.value = "global"; fillScope();
    view.hidden = true; tab.classList.remove("selected"); tab.removeAttribute("aria-current");
  } };
}
