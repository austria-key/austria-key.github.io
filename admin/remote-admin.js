import { renderJournal, renderRanking } from "./video-reports.js?v=20261231-ux1";

export function mountRemoteAdmin({ doc, client, run, confirm, selectView, el, iconButton, download, errorText }) {
  const tab = doc.getElementById("tab-remote"), rights = doc.getElementById("key-rights");
  if (!tab || !rights) return null;
  const view = el("div"); view.id = "remote-view"; view.hidden = true;
  doc.getElementById("admin-view").append(view);
  let epoch = 0, offset = 0, keyPage = 0, currentPanel = "sessions", keyRows = [], registry = [];
  let timer, pollBusy = false, lastUpdate = "", sessionSnapshot, savedLimits = null;
  const chosen = new Set(); let selectionRevision = 0;
  function button(text, fn, style) {
    const node = el("button", text, style); node.type = "button"; node.addEventListener("click", fn); return node;
  }
  function option(input, value, title) {
    const entry = el("option", title); entry.value = value; input.append(entry);
  }
  function feedback(node, text = "", failure = false) {
    node.textContent = text; node.hidden = !text;
    node.className = failure ? "inline-status failed" : "inline-status";
  }
  function status() {
    const node = el("span"); node.setAttribute("role", "status"); feedback(node); return node;
  }
  function checkbox(input, title = "") {
    const label = el("label", null, "check-hit");
    input.type = "checkbox"; label.append(input);
    if (title) label.append(el("span", title));
    return label;
  }
  const remoteTitle = "Камеры и открытие шлагбаума через интернет";
  const panelStatus = status(), filterSummary = el("div", null, "filter-summary"), applied = { stats: { period: "1" }, journal: { period: "" } };
  const period = el("select"), includeUnlimited = el("input"), periodLabel = el("label", "Период (МСК)");
  for (const [value, text] of [["1", "Сегодня"], ["7", "7 дней"], ["30", "30 дней"], ["custom", "Свои даты"], ["", "Всё время"]]) option(period, value, text);
  period.name = "period"; periodLabel.append(period);
  const includeLabel = checkbox(includeUnlimited, "Включить безлимитные ключи");
  const ranking = el("div"), totals = el("details", null, "remote-options"), sessionStatus = status();
  const form = el("form", null, "form-grid remote-filters"), fields = {};
  form.append(periodLabel);
  for (const [name, title, type] of [["apartment_id", "Квартира", "text"], ["key_id", "QR", "select"], ["action", "Событие", "select"], ["since", "С", "datetime-local"], ["until", "По", "datetime-local"]]) {
    const label = el("label", title), input = el(type === "select" ? "select" : "input"); input.name = name; if (type !== "select") input.type = type; fields[name] = input; label.append(input); form.append(label);
  }
  const apply = el("button", "Применить"); apply.type = "submit"; form.append(includeLabel, apply);
  const actions = el("div", null, "actions remote-refresh");
  const keys = el("tbody"), sessions = el("tbody"), events = el("tbody"), statistics = el("div", null, "remote-stats"), limitSummary = el("p");
  function section(title, body) { const section = el("section"); section.append(el("h2", title), body); view.append(section); return section; }
  function table(headers, body) { const wrap = el("div", null, "table-wrap"), table = el("table"), head = el("thead"), row = el("tr"); headers.forEach((title) => row.append(el("th", title))); head.append(row); table.append(head, body); wrap.append(table); return wrap; }
  const panelNav = el("nav", null, "tabs remote-tabs"); panelNav.setAttribute("aria-label", "Раздел удалённого доступа"); const filters = el("details", null, "remote-options"), filterTitle = el("summary", "Фильтры");
  filters.open = !globalThis.matchMedia?.("(max-width: 800px)").matches;
  filters.append(filterTitle, form);
  view.append(panelNav, filterSummary, filters, panelStatus);
  const keyTable = table(["", "Квартира / QR", remoteTitle, "Bluetooth: шлагбаум", "Bluetooth: калитка", "Просмотр"], keys);
  const keySection = section("Разрешения ключей", keyTable);
  keySection.className = "remote-rights";
  const sessionSection = section("Смотрят сейчас", table(["Квартира", "QR №", "Начало (МСК)", "Действие"], sessions));
  sessionSection.append(sessionStatus);
  totals.append(el("summary", "Общие показатели с учётом безлимитных ключей"), statistics);
  const statsSection = section("Время просмотра по ключам", ranking); statsSection.append(totals);
  const limitForm = el("form", null, "form-grid limit-form"), limitInputs = {};
  const scopeLabel = el("label", "Область"), scope = el("select");
  for (const [value, title] of [["global", "Общие"], ["key", "Ключ"], ["apartment", "Квартира"]]) { const option = el("option", title); option.value = value; scope.append(option); }
  scopeLabel.append(scope); limitForm.append(scopeLabel);
  const scopeIdLabel = el("label", "QR / квартира"), scopeId = el("select"); scopeIdLabel.append(scopeId); limitForm.append(scopeIdLabel);
  const limitNames = { key_limit: "На ключ в сутки", apartment_limit: "На квартиру в сутки", session_seconds: "За сеанс" };
  const unlimited = el("input"); unlimited.name = "unlimited";
  const unlimitedLabel = checkbox(unlimited, "Безлимитный просмотр");
  limitForm.append(unlimitedLabel);
  for (const [name, max] of [["key_limit", 1200], ["apartment_limit", 3600], ["session_seconds", 600]]) {
    const box = el("fieldset", null, "time-pair");
    box.append(el("legend", limitNames[name]));
    const parts = ["min", "sec"].map((unit, i) => {
      const label = el("label", i ? "сек" : "мин"), input = el("input");
      input.name = name + "-" + unit; input.type = "number"; input.inputMode = "numeric";
      input.min = "0"; input.max = String(i ? 59 : max / 60); input.required = true; input.step = "1";
      label.append(input); box.append(label); return input;
    });
    const [minutes, seconds] = parts;
    function value() { return Number(minutes.value) * 60 + Number(seconds.value); }
    function validate() {
      const valid = parts.every((part) => part.value !== "" && Number.isInteger(Number(part.value)) &&
        Number(part.value) >= 0 && Number(part.value) <= Number(part.max)) && value() >= 1 && value() <= max;
      seconds.setCustomValidity(valid ? "" : `Укажите время от 1 с до ${duration(max)}.`);
      return valid;
    }
    for (const part of parts) part.addEventListener("input", validate);
    limitInputs[name] = { box, value, validate, set(n) {
      minutes.value = String(Math.floor(n / 60)); seconds.value = String(n % 60); validate();
    } };
    limitForm.append(box);
  }
  const limitStatus = status();
  const saveLimits = el("button", "Сохранить лимиты"); saveLimits.type = "submit"; limitForm.append(saveLimits, limitStatus);
  const limitSection = el("div"); limitSection.append(limitSummary, limitForm); const limitBand = section("Лимиты", limitSection);
  const journalSection = section("Журнал", table(["Время (МСК)", "Квартира", "QR №", "Событие", "Результат"], events));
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
  const actionSummary = el("span", "", "action-summary");
  const selectFiltered = button("", () => {
    const available = matchingKeys().filter(({ key }) => key.status !== "revoked");
    if (available.length <= 500) setSelection(available, true);
  });
  bulk.hidden = true; bulk.append(selectedCount, selectFiltered, button("Снять выделение", resetSelection), operation, actionSummary, applyBulk);
  const selectAllLabel = el("label", null, "checkbox-label"), selectAll = el("input");
  selectAll.type = "checkbox"; selectAll.setAttribute("aria-label", "Выбрать на странице");
  selectAllLabel.title = "Все доступные QR на этой странице";
  selectAllLabel.append(selectAll, el("span", "Выбрать на странице"));
  keys.parentNode.children[0].children[0].children[0].append(selectAllLabel);
  function resetSelection() {
    selectionRevision++; chosen.clear();
    for (const item of keyRows) item.check.checked = false;
    bulk.hidden = true; selectAll.checked = selectAll.indeterminate = false;
    operation.value = ""; actionSummary.hidden = true; actionSummary.textContent = ""; applyBulk.disabled = true;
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
  function pageKeys() {
    return matchingKeys().slice(keyPage * 20, keyPage * 20 + 20).filter(({ key }) => key.status !== "revoked");
  }
  function setSelection(items, enabled) {
    selectionRevision++;
    for (const { key, check } of items) {
      check.checked = enabled;
      if (enabled) chosen.add(key.key_id); else chosen.delete(key.key_id);
    }
    updateSelection();
  }
  function updateSelection() {
    const page = pageKeys(), all = matchingKeys().filter(({ key }) => key.status !== "revoked");
    const count = page.filter(({ key }) => chosen.has(key.key_id)).length;
    bulk.hidden = !chosen.size || currentPanel !== "keys" || !client.remoteManageAllowed;
    selectedCount.textContent = `Выбрано: ${chosen.size}${chosen.size > 500 ? ". Не более 500 за одно действие. Уточните фильтр." : ""}`;
    selectAll.disabled = !page.length;
    selectAll.checked = count > 0 && count === page.length;
    selectAll.indeterminate = count > 0 && count < page.length;
    selectFiltered.textContent = `Выбрать все ${all.length} по фильтру`;
    selectFiltered.hidden = all.length <= page.length || all.length === chosen.size;
    selectFiltered.disabled = all.length > 500;
    if (all.length > 500) selectFiltered.title = "Не более 500 за одно действие. Уточните фильтр.";
    else selectFiltered.removeAttribute("title");
    actionSummary.textContent = operation.value;
    actionSummary.hidden = !operation.value;
    applyBulk.disabled = !chosen.size || chosen.size > 500 || !operation.value;
  }
  selectAll.addEventListener("change", () => setSelection(pageKeys(), selectAll.checked));
  function showPanel(name) {
    currentPanel = name;
    resetSelection();
    for (const [id, panel] of Object.entries(panels)) panel.hidden = id !== name;
    for (const [id, node] of Object.entries(panelButtons)) {
      node.hidden = !client.remoteManageAllowed && ["stats", "limits"].includes(id);
      node.setAttribute("aria-pressed", String(id === name));
    }
    panelNav.hidden = name === "keys";
    fields.action.parentNode.hidden = name !== "journal";
    fields.key_id.parentNode.hidden = !client.remoteManageAllowed;
    includeLabel.hidden = name !== "stats";
    filters.hidden = filterSummary.hidden = !applied[name];
    if (applied[name]) restoreFilters();
    exportButton.hidden = name !== "journal" || !client.remoteManageAllowed;
    paging.hidden = name !== "journal";
  }
  for (const [name, title] of [["sessions", "Смотрят сейчас"], ["stats", "Статистика"], ["limits", "Лимиты"], ["journal", "Журнал"]]) {
    panelButtons[name] = button(title, () => run(() => open(name)));
    panelNav.append(panelButtons[name]);
  }
  panelNav.append(actions);
  const keyTools = el("div", null, "actions remote-key-tools"), search = el("input"), qrFilter = el("input"), permissionFilter = el("select");
  search.type = "search"; search.placeholder = "Квартира"; search.setAttribute("aria-label", "Поиск по квартире");
  qrFilter.inputMode = "numeric"; qrFilter.placeholder = "№ QR"; qrFilter.setAttribute("aria-label", "Номер QR");
  for (const [value, title] of [["", "Все разрешения"], ["remote_open", remoteTitle], ["ble_gate", "Bluetooth шлагбаума разрешён"], ["ble_wicket", "Bluetooth калитки разрешён"], ["revoked", "Отозванные"]]) { const option = el("option", title); option.value = value; permissionFilter.append(option); }
  permissionFilter.setAttribute("aria-label", "Фильтр разрешений");
  const keyPrevious = el("button", "←"), keyNext = el("button", "→"), keyCount = el("span"); keyCount.setAttribute("aria-live", "polite"); keyPrevious.type = keyNext.type = "button"; keyPrevious.title = "Предыдущая страница прав"; keyNext.title = "Следующая страница прав"; keyPrevious.setAttribute("aria-label", keyPrevious.title); keyNext.setAttribute("aria-label", keyNext.title); keyPrevious.addEventListener("click", () => { keyPage--; renderKeyPage(); }); keyNext.addEventListener("click", () => { keyPage++; renderKeyPage(); });
  keyTools.append(search, qrFilter, permissionFilter, keyPrevious, keyCount, keyNext);
  const keyHeading = el("div", null, "section-heading");
  keyHeading.append(keySection.children[0], iconButton("reboot", "Обновить права", () => run(load)));
  keySection.replaceChildren(keyHeading, keyTools, bulk, keyTable);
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
  function updateDates() {
    for (const field of [fields.since, fields.until]) {
      field.disabled = field.parentNode.hidden = period.value !== "custom";
      field.setCustomValidity("");
    }
  }
  period.addEventListener("change", updateDates);
  for (const input of [fields.since, fields.until]) input.addEventListener("input", () => fields.until.setCustomValidity(""));
  const reset = button("Сбросить", () => run(async () => {
    applied[currentPanel] = { period: currentPanel === "stats" ? "1" : "" };
    offset = 0; restoreFilters(); await load();
  }));
  function restoreFilters() {
    const state = applied[currentPanel];
    period.value = state.period; includeUnlimited.checked = !!state.include;
    for (const [name, input] of Object.entries(fields)) input.value = state[name] || "";
    updateDates();
    const summary = [period.selectedOptions[0]?.textContent];
    if (state.period === "custom") {
      summary[0] = [state.since && "с " + time(toSeconds(state.since)), state.until && "по " + time(toSeconds(state.until))].filter(Boolean).join(" ");
    }
    if (state.apartment_id) summary.push(state.apartment_id);
    if (state.key_id) summary.push(fields.key_id.selectedOptions[0]?.textContent || "Выбранный QR");
    if (state.action) summary.push(eventLabels[state.action]);
    if (currentPanel === "stats") summary.push(state.include ? "Все ключи" : "Ключи с лимитом");
    filterSummary.replaceChildren(el("span", summary.join(" · ") + " (МСК)"), reset);
  }
  function toSeconds(value) { return Math.floor(Date.parse(value + "+03:00") / 1000); }
  function query(extra = {}) {
    const result = new URLSearchParams(extra), state = applied[currentPanel];
    for (const name of ["key_id", "apartment_id", "action"]) if (state[name]) result.set(name, state[name]);
    if (state.period === "custom") {
      for (const name of ["since", "until"]) if (state[name]) result.set(name, String(toSeconds(state[name])));
    } else if (state.period) {
      const today = Math.floor((Date.now() / 1000 + 10800) / 86400) * 86400 - 10800;
      result.set("since", String(today - (Number(state.period) - 1) * 86400));
      result.set("until", String(today + 86400));
    }
    return result;
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (period.value === "custom" && ((!fields.since.value && !fields.until.value) ||
        toSeconds(fields.since.value) > toSeconds(fields.until.value))) {
      fields.until.setCustomValidity("Укажите период. Дата окончания не должна быть раньше начала.");
      fields.until.reportValidity(); return;
    }
    const values = { period: period.value, include: currentPanel === "stats" && includeUnlimited.checked };
    for (const [name, input] of Object.entries(fields)) if (!input.parentNode.hidden) values[name] = input.value.trim();
    applied[currentPanel] = values; offset = 0; restoreFilters();
    if (globalThis.matchMedia?.("(max-width: 800px)").matches) filters.open = false;
    run(load);
  });
  function time(value) { return value ? new Date(value * 1000).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }) : "—"; }
  const number = (value) => Number(value).toLocaleString("ru-RU", { useGrouping: true, maximumFractionDigits: 2 });
  function duration(value) { let seconds = Math.max(0, Math.floor(Number(value) || 0)); const hours = Math.floor(seconds / 3600); seconds %= 3600; const minutes = Math.floor(seconds / 60); seconds %= 60; return [hours ? `${number(hours)} ч` : "", minutes ? `${minutes} мин` : "", seconds || (!hours && !minutes) ? `${seconds} с` : ""].filter(Boolean).join(" "); }
  function traffic(value) { let amount = Math.max(0, Number(value) || 0), unit = 0; const units = ["Б", "КБ", "МБ", "ГБ"]; while (amount >= 1000 && unit < units.length - 1) { amount /= 1000; unit++; } return `${number(amount)} ${units[unit]}`; }
  function line(body, values) { const row = el("tr"); values.forEach((value) => row.append(el("td", value))); body.append(row); return row; }
  function keyName(key) { return `${key.apartment}, QR № ${key.apartment_number}`; }
  function editLimit(keyId) {
    if (!client.remoteManageAllowed || !keyId) return;
    run(() => open("limits", keyId));
  }
  function renderKeys(current) {
    resetSelection(); keyRows = []; keys.replaceChildren();
    for (const key of registry) {
      const revoked = key.status === "revoked";
      const row = line(keys, ["", `${key.apartment} / QR № ${key.apartment_number}${revoked ? " (отозван)" : ""}`, "", "", "", ""]);
      const check = el("input"), note = status();
      row.children[1].append(note);
      check.disabled = revoked; check.setAttribute("aria-label", "Выбрать: " + keyName(key));
      check.addEventListener("change", () => setSelection([{ key, check }], check.checked));
      row.children[0].append(checkbox(check));
      const toggles = {};
      keyRows.push({ key, row, check, toggles, note });
      for (const [index, permission, title] of [[2, "remote_open", remoteTitle], [3, "ble_gate", "Bluetooth: шлагбаум"], [4, "ble_wicket", "Bluetooth: калитка"]]) {
        const toggle = el("input"); toggles[permission] = toggle;
        toggle.checked = key[permission] === true; toggle.disabled = revoked;
        toggle.setAttribute("aria-label", title + ": " + keyName(key));
        toggle.addEventListener("change", () => {
          const enabled = toggle.checked;
          toggle.checked = key[permission] === true;
          run(async () => {
            if (!client.remoteManageAllowed || revoked || current !== epoch) return;
            const description = `${keyName(key)}. ${title}: ${enabled ? "разрешить" : "запретить"}.`;
            if (!await confirm("Изменить разрешение?", description, "Сохранить", !enabled) || current !== epoch) return;
            await changeRights([key.key_id], permission, enabled, note);
          }, { mutation: true });
        });
        row.children[index].append(checkbox(toggle));
      }
      const edit = button(key.unlimited ? "Безлимит" : duration(key.session_seconds ?? 60), () => {
        if (!revoked && current === epoch) editLimit(key.key_id);
      }, "ranking-limit");
      edit.title = "Настроить просмотр: " + keyName(key);
      edit.setAttribute("aria-label", edit.title + ", " + edit.textContent);
      edit.disabled = revoked;
      row.children[5].append(edit);
    }
    renderKeyPage();
  }
  async function changeRights(keyIds, permission, enabled, notice) {
    const current = epoch, ids = new Set(keyIds);
    const rows = keyRows.filter(({ key }) => ids.has(key.key_id));
    feedback(notice, "Сохранение…");
    let verified;
    try {
      await client.request("api/remote/permissions", { body: { key_ids: keyIds, [permission]: enabled } });
    } catch (error) {
      if (current !== epoch || !client.remoteManageAllowed) return;
      if (error.code && !["NETWORK_ERROR", "INVALID_RESPONSE"].includes(error.code)) {
        feedback(notice, errorText?.(error) || "Изменения не сохранены.", true); return;
      }
      feedback(notice, "Сверка с сервером…");
      try {
        const result = await client.request("api/remote/keys?");
        verified = new Map(result.keys.map((key) => [key.key_id, key]));
      } catch {
        if (current === epoch) feedback(notice, "Не удалось проверить изменения. Обновите права перед повтором.", true);
        return;
      }
    }
    if (current !== epoch || !client.remoteManageAllowed) return;
    let matches = 0;
    for (const { key, toggles } of rows) {
      const value = verified ? verified.get(key.key_id)?.[permission] : enabled;
      if (typeof value === "boolean") key[permission] = toggles[permission].checked = value;
      if (value === enabled) matches++;
    }
    const ok = matches === keyIds.length;
    if (notice === panelStatus && ok) resetSelection();
    if (permissionFilter.value === permission) {
      resetSelection(); renderKeyPage(); notice = panelStatus;
    }
    feedback(notice, ok ? (verified ? "Сверено с сервером" : "Сохранено") + (ids.size > 1 ? ": " + matches : "") :
      `Подтверждено: ${matches} из ${ids.size}. Обновите права.`, !ok);
  }

  function leave() {
    epoch++; resetSelection(); savedLimits = null;
    doc.defaultView?.clearInterval(timer); timer = undefined;
  }
  async function open(name, keyId = "") {
    if (!client.remoteAllowed) { selectView("remote", name === "keys"); return; }
    if (["keys", "limits", "stats"].includes(name) && !client.remoteManageAllowed) return;
    leave(); selectView("remote", name === "keys"); showPanel(name);
    if (name === "limits" && keyId) scope.value = "key";
    if (name === "sessions") timer = doc.defaultView?.setInterval(poll, 15000);
    await load(keyId);
  }
  async function poll() {
    if (view.hidden || view.inert || doc.hidden || pollBusy || currentPanel !== "sessions" || !client.remoteAllowed) return;
    pollBusy = true;
    try { await readSessions(epoch); } finally { pollBusy = false; }
  }
  doc.addEventListener?.("visibilitychange", poll);
  async function readSessions(current) {
    try {
      const result = await client.request("api/remote/sessions");
      if (current !== epoch || !client.remoteAllowed) return;
      lastUpdate = new Date().toLocaleTimeString("ru-RU", { timeZone: "Europe/Moscow" });
      feedback(sessionStatus, "Обновлено в " + lastUpdate + " МСК");
      const snapshot = JSON.stringify([client.remoteManageAllowed, result.sessions]);
      if (snapshot === sessionSnapshot) return;
      sessionSnapshot = snapshot;
      sessions.replaceChildren();
      for (const session of result.sessions) {
        const row = line(sessions, [session.apartment_id, session.qr_number == null ? "Неизвестен" : `№ ${session.qr_number}`, time(session.started_at), ""]);
        if (client.remoteManageAllowed) row.lastChild.append(iconButton("reject", "Завершить сеанс", () => run(async () => {
          if (!client.remoteManageAllowed || currentPanel !== "sessions" ||
              !await confirm("Завершить сеанс?", `${session.apartment_id}, QR № ${session.qr_number ?? "—"}`, "Завершить")) return;
          await client.request("api/remote/terminate", { body: { session_id: session.session_id } }); await load();
        }, { mutation: true }), true));
      }
      if (!result.sessions.length) line(sessions, ["Нет активных просмотров", "", "", ""]);
    } catch {
      if (current === epoch) feedback(sessionStatus, lastUpdate ? `Данные устарели. Последнее обновление: ${lastUpdate} МСК.` : "Не удалось загрузить сеансы. Повтор через 15 с.", true);
    }
  }
  async function load(keyId = "") {
    if (!client.remoteAllowed) return;
    const current = ++epoch;
    feedback(panelStatus);
    if (currentPanel === "sessions") return readSessions(current);
    if (currentPanel === "keys") { resetSelection(); keyRows = []; keys.replaceChildren(); }
    if (currentPanel === "limits") clearLimits();
    if (currentPanel === "stats") { ranking.replaceChildren(); statistics.replaceChildren(); }
    if (currentPanel === "journal") { events.replaceChildren(); pageRange.textContent = ""; previous.disabled = next.disabled = true; }
    try {
      if (client.remoteManageAllowed && (["keys", "limits"].includes(currentPanel) || !registry.length)) {
        const result = await client.request("api/remote/keys?");
        if (current !== epoch || !client.remoteManageAllowed) return;
        registry = result.keys;
        fields.key_id.replaceChildren(); option(fields.key_id, "", "Все QR");
        for (const key of registry) {
          if (key.revoked) key.status = "revoked";
          option(fields.key_id, key.key_id, keyName(key));
        }
        if (applied[currentPanel]) restoreFilters();
      }
      if (currentPanel === "keys") return renderKeys(current);
      if (currentPanel === "limits") {
        fillScope(keyId || scopeId.value);
        await readLimits(current);
        if (keyId) limitBand.scrollIntoView?.({ block: "start" });
        return;
      }
      if (currentPanel === "journal") {
        const { entries } = await client.request("api/remote/journal?" + query({ limit: "21", offset: String(offset) }));
        if (current !== epoch) return;
        events.parentNode.parentNode.scrollTop = 0;
        renderJournal(events, entries.slice(0, 20), {
          el, duration, time, eventLabels, outcomeLabels,
          async fetchEvents(sessionId, start) {
            const details = new URLSearchParams({ session_id: sessionId, offset: start, limit: 21 });
            const entry = entries.find((item) => item.action === "session" && item.session_id === sessionId);
            if (entry?.key_id) details.set("key_id", entry.key_id);
            const page = await client.request("api/remote/events?" + details);
            return page.events;
          },
        });
        previous.disabled = offset === 0; next.disabled = entries.length <= 20;
        pageRange.textContent = entries.length ? `${offset + 1}–${offset + Math.min(entries.length, 20)}` : "0";
        return;
      }
      const params = query(), rankingQuery = new URLSearchParams(params);
      if (applied.stats.include) rankingQuery.set("include_unlimited", "1");
      const result = await client.request("api/remote/ranking?" + rankingQuery);
      if (current !== epoch) return;
      renderRanking(ranking, result.rows, { el, duration, number, editLimit });
      const stats = await client.request("api/remote/stats?" + params);
      if (current !== epoch) return;
      const labels = { connections: "Подключения", first_frames: "Первые кадры", views: "Просмотры", commands: "Команды открытия", events: "События", active_sessions: "Текущие просмотры", denials: "Отказы", view_seconds: "Время просмотра", bytes_sent: "Трафик" };
      for (const [name, value] of Object.entries(stats)) if (typeof value === "number") {
        const formatted = name === "bytes_sent" ? traffic(value) : name === "view_seconds" ? duration(value) : number(value);
        statistics.append(el("p", `${labels[name] || "Другой показатель"}: ${formatted}`));
      }
    } catch (error) {
      if (current === epoch) feedback(panelStatus, errorText?.(error) || "Не удалось загрузить данные. Обновите раздел.", true);
    }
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
    ["Разрешить камеры и открытие шлагбаума через интернет", { remote_open: true }],
    ["Запретить камеры и открытие шлагбаума через интернет", { remote_open: false }],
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
    const [title, changes] = command, revision = selectionRevision;
    const [[permission, enabled]] = Object.entries(changes);
    const ids = matchingKeys().filter(({ key }) => key.status !== "revoked" && chosen.has(key.key_id) &&
      key[permission] !== enabled).map(({ key }) => key.key_id);
    if (!ids.length) { feedback(panelStatus, "У выбранных ключей это право уже настроено."); return; }
    const filters = [search.value && "квартира " + search.value, qrFilter.value && "QR № " + qrFilter.value,
      permissionFilter.value && permissionFilter.selectedOptions[0].textContent].filter(Boolean);
    const outside = chosen.size - pageKeys().filter(({ key }) => chosen.has(key.key_id)).length;
    const coverage = outside ? ` Из них на других страницах: ${outside}.` : " Только текущая страница.";
    const description = `Фильтр: ${filters.join(", ") || "все ключи"}. Выбрано: ${chosen.size}.${coverage} Изменится: ${ids.length}.`;
    if (!await confirm(title + "?", description, "Сохранить", !enabled) ||
        !client.remoteManageAllowed || currentPanel !== "keys" || revision !== selectionRevision) return;
    await changeRights(ids, permission, enabled, panelStatus);
  }, { mutation: true }));
  function limitQuery() {
    const query = new URLSearchParams();
    if (scope.value === "key" && scopeId.value) {
      query.set("key_id", scopeId.value);
      const key = registry.find((key) => key.key_id === scopeId.value);
      if (key) query.set("apartment_id", key.apartment);
    }
    if (scope.value === "apartment" && scopeId.value) query.set("apartment_id", scopeId.value);
    return query;
  }
  function clearLimits() {
    savedLimits = null; saveLimits.disabled = true;
    limitSummary.textContent = ""; feedback(limitStatus); updateLimitFields();
  }
  function updateLimitFields() {
    const key = scope.value === "key";
    unlimitedLabel.hidden = !key || !savedLimits;
    for (const [name, input] of Object.entries(limitInputs)) {
      input.box.disabled = input.box.hidden = !savedLimits || (key && unlimited.checked) ||
        (name === "key_limit" && scope.value === "apartment") || (name === "apartment_limit" && key);
    }
  }
  function renderLimits(limits) {
    if (!Number.isInteger(limits.session_seconds) || limits.session_seconds < 1 || limits.session_seconds > 600 ||
        (limits.unlimited != null && typeof limits.unlimited !== "boolean")) throw new Error("INVALID_LIMITS_RESPONSE");
    savedLimits = limits;
    unlimited.checked = limits.unlimited === true;
    const parts = [];
    if (scope.value === "key") parts.push(`Ключ: ${duration(limits.key_seconds)} из ${duration(limits.key_limit)}`);
    if (scope.value !== "global") parts.push(`Квартира: ${duration(limits.apartment_seconds)} из ${duration(limits.apartment_limit)}`);
    if (scope.value === "global") parts.push(`На ключ: ${duration(limits.key_limit)}, на квартиру: ${duration(limits.apartment_limit)} в сутки`);
    parts.push("Сеанс: " + duration(limits.session_seconds));
    limitSummary.textContent = unlimited.checked ? "Без суточного ограничения. Сеанс: " + duration(limits.session_seconds) : parts.join(" · ");
    for (const [name, input] of Object.entries(limitInputs)) input.set(limits[name]);
    updateLimitFields(); saveLimits.disabled = false;
  }
  async function readLimits(current) {
    clearLimits();
    if (scope.value !== "global" && !scopeId.value) return;
    const result = await client.request("api/remote/limits?" + limitQuery());
    if (current === epoch && currentPanel === "limits" && client.remoteManageAllowed) renderLimits(result);
  }
  function refreshLimits() {
    run(async () => {
      try { await readLimits(++epoch); }
      catch { feedback(limitStatus, "Не удалось загрузить лимиты. Обновите раздел.", true); }
    });
  }
  function fillScope(selected = "") {
    scopeId.required = scope.value !== "global";
    scopeId.disabled = scopeIdLabel.hidden = !scopeId.required;
    scopeId.replaceChildren();
    if (scopeId.required) {
      option(scopeId, "", scope.value === "key" ? "Выберите QR" : "Выберите квартиру");
      const keys = registry.filter((key) => key.status !== "revoked");
      if (scope.value === "key") for (const key of keys) option(scopeId, key.key_id, keyName(key));
      else for (const apartment of new Set(keys.map((key) => key.apartment))) option(scopeId, apartment, apartment);
    }
    scopeId.value = scopeId.required ? selected : "";
    if (selected && !scopeId.value && scopeId.required) feedback(panelStatus, "Ключ недоступен для изменения.", true);
  }
  scope.addEventListener("change", () => { fillScope(); refreshLimits(); });
  scopeId.addEventListener("change", refreshLimits);
  unlimited.addEventListener("change", () => {
    if (!unlimited.checked && savedLimits?.unlimited) limitInputs.session_seconds.set(60);
    updateLimitFields();
  });
  limitForm.addEventListener("submit", (event) => { event.preventDefault(); run(async () => {
    if (!client.remoteManageAllowed || currentPanel !== "limits" || !savedLimits || saveLimits.disabled) return;
    const current = epoch, id = scopeId.value.trim(), type = scope.value;
    if (type !== "global" && !id) return;
    const limits = {}, descriptions = [];
    if (type === "key" && unlimited.checked !== !!savedLimits.unlimited) {
      limits.unlimited = unlimited.checked;
      descriptions.push(unlimited.checked ? "Включить безлимитный просмотр." : "Выключить безлимитный просмотр.");
      descriptions.push("Текущий сеанс этого ключа завершится.");
    }
    for (const [name, input] of Object.entries(limitInputs)) {
      if (input.box.hidden) continue;
      if (!input.validate()) { limitForm.reportValidity?.(); return; }
      const value = input.value();
      if (value === savedLimits[name] && !(name === "session_seconds" && savedLimits.unlimited)) continue;
      limits[name] = value;
      descriptions.push(`${limitNames[name]}: ${duration(savedLimits[name])} → ${duration(value)}.`);
    }
    if (!descriptions.length) { feedback(limitStatus, "Лимиты не изменились."); return; }
    if (!("apartment_limit" in limits)) descriptions.push("Лимит квартиры без изменений.");
    const target = type === "global" ? "Общие лимиты" : (type === "apartment" ? "Квартира " : "") + scopeId.selectedOptions[0].textContent;
    if (!await confirm("Сохранить лимиты?", target + ". " + descriptions.join(" "), "Сохранить", false) ||
        current !== epoch || !client.remoteManageAllowed) return;
    let uncertain = false;
    try {
      await client.request("api/remote/limits", { body: { scope: type, scope_id: id, limits } });
    } catch (error) {
      if (current !== epoch) return;
      if (error.code && !["NETWORK_ERROR", "INVALID_RESPONSE"].includes(error.code)) {
        feedback(limitStatus, errorText?.(error) || "Изменения не сохранены.", true); return;
      }
      uncertain = true;
    }
    if (current !== epoch) return;
    try {
      await readLimits(current);
      if (current !== epoch) return;
      const ok = Object.entries(limits).every(([name, value]) => value === savedLimits[name]);
      feedback(limitStatus, ok ? (uncertain ? "Сверено с сервером" : "Сохранено") :
        "Не все изменения подтверждены. Показаны значения с сервера.", !ok);
    } catch {
      if (current === epoch) feedback(limitStatus, "Не удалось проверить изменения. Обновите лимиты перед повтором.", true);
    }
  }, { mutation: true }); });
  tab.addEventListener("click", () => run(() => open("sessions")));
  rights.addEventListener("click", () => run(() => open("keys")));
  return { leave, open, clear() {
    leave(); offset = 0; keyPage = 0; currentPanel = "sessions"; keyRows = []; registry = [];
    search.value = qrFilter.value = permissionFilter.value = "";
    keys.replaceChildren(); sessions.replaceChildren(); events.replaceChildren(); statistics.replaceChildren(); ranking.replaceChildren();
    fields.key_id.replaceChildren(); keyCount.textContent = pageRange.textContent = "";
    sessionSnapshot = undefined; lastUpdate = ""; feedback(sessionStatus); feedback(panelStatus);
    applied.stats = { period: "1" }; applied.journal = { period: "" }; filterSummary.replaceChildren();
    form.reset(); limitForm.reset(); scope.value = "global"; fillScope(); clearLimits();
    view.hidden = true; tab.classList.remove("selected"); tab.removeAttribute("aria-current");
  } };
}
