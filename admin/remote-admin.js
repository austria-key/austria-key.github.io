export function mountRemoteAdmin({ doc, client, run, confirm, selectView, el, iconButton, download }) {
  const nav = doc.querySelector("#admin-view nav");
  if (!nav) return null;
  const tab = el("button", "Удалённый доступ"); tab.id = "tab-remote"; tab.hidden = true; nav.append(tab);
  const view = el("div"); view.id = "remote-view"; view.hidden = true;
  doc.getElementById("admin-view").append(view);
  let epoch = 0, offset = 0;
  const chosen = new Set();
  const form = el("form", null, "form-grid"), fields = {};
  for (const [name, title, type] of [["apartment_id", "Квартира", "text"], ["key_id", "Ключ", "text"], ["action", "Событие", "text"], ["since", "С", "datetime-local"], ["until", "По", "datetime-local"]]) {
    const label = el("label", title), input = el("input"); input.name = name; input.type = type; fields[name] = input; label.append(input); form.append(label);
  }
  const apply = el("button", "Применить"); apply.type = "submit"; form.append(apply);
  const actions = el("div", null, "actions");
  const keys = el("tbody"), sessions = el("tbody"), events = el("tbody"), statistics = el("div"), limitSummary = el("p");
  function section(title, body) { const section = el("section"); section.append(el("h2", title), body); view.append(section); return section; }
  function table(headers, body) { const wrap = el("div", null, "table-wrap"), table = el("table"), head = el("thead"), row = el("tr"); headers.forEach((title) => row.append(el("th", title))); head.append(row); table.append(head, body); wrap.append(table); return wrap; }
  section("Удалённый доступ", form); view.append(actions);
  const keySection = section("Разрешения ключей", table(["Выбор", "Квартира / QR", "Ключ", "Удалённое открытие шлагбаума", "Bluetooth: шлагбаум", "Bluetooth: калитка", "Просмотр"], keys));
  section("Смотрят сейчас", table(["Квартира", "QR №", "Сеанс", "Начало", "Действие"], sessions));
  const statsSection = section("Статистика", statistics);
  const limitForm = el("form", null, "form-grid"), limitInputs = {};
  const scopeLabel = el("label", "Область"), scope = el("select");
  for (const [value, title] of [["global", "Общие"], ["key", "Ключ"], ["apartment", "Квартира"]]) { const option = el("option", title); option.value = value; scope.append(option); }
  scopeLabel.append(scope); limitForm.append(scopeLabel);
  const scopeIdLabel = el("label", "Ключ / квартира"), scopeId = el("input"); scopeId.maxLength = 128; scopeIdLabel.append(scopeId); limitForm.append(scopeIdLabel);
  for (const [name, title, maximum] of [["key_limit", "Секунд на ключ в сутки", 1200], ["apartment_limit", "Секунд на квартиру в сутки", 3600], ["session_seconds", "Длительность сеанса, секунд", 600]]) {
    const label = el("label", title), input = el("input"); input.type = "number"; input.min = "1"; input.max = String(maximum); input.required = true; input.step = "1"; limitInputs[name] = input; label.append(input); limitForm.append(label);
  }
  const saveLimits = el("button", "Сохранить лимиты"); saveLimits.type = "submit"; limitForm.append(saveLimits);
  const limitSection = el("div"); limitSection.append(limitSummary, limitForm); const limitBand = section("Лимиты", limitSection);
  section("Журнал", table(["Время", "Квартира", "QR №", "Событие", "Результат"], events));
  function query(extra = {}) {
    const result = new URLSearchParams(extra);
    for (const [name, input] of Object.entries(fields)) if (input.value) result.set(name, ["since", "until"].includes(name) ? String(Math.floor(new Date(input.value).getTime() / 1000)) : input.value.trim());
    return result;
  }
  function subset(names) { const all = query(); for (const key of [...all.keys()]) if (!names.includes(key)) all.delete(key); return all; }
  function time(value) { return value ? new Date(value * 1000).toLocaleString("ru-RU", { timeZone: "Europe/Moscow" }) : "—"; }
  function line(body, values) { const row = el("tr"); values.forEach((value) => row.append(el("td", value))); body.append(row); return row; }
  function keyViewLimits(cell, key, current) {
    const editor = el("form", null, "key-view-editor"), summary = el("span", "", "key-view-summary"); editor.hidden = true;
    const secondsLabel = el("label", "Таймер, с"), seconds = el("input");
    seconds.type = "number"; seconds.name = `remote-session-${key.key_id}`; seconds.min = "1"; seconds.max = "600"; seconds.step = "1"; seconds.required = true;
    seconds.setAttribute("aria-label", `Таймер просмотра: ${key.key_id}`); secondsLabel.append(seconds);
    const unlimitedLabel = el("label", null, "checkbox-label"), unlimited = el("input"); unlimited.type = "checkbox"; unlimited.name = `remote-unlimited-${key.key_id}`;
    unlimited.setAttribute("aria-label", `Безлимитный просмотр: ${key.key_id}`); unlimitedLabel.append(unlimited, el("span", "Безлимитный просмотр"));
    let ready = false;
    const available = () => current === epoch && client.remoteManageAllowed && key.status !== "revoked";
    const path = "api/remote/limits?" + new URLSearchParams({ key_id: key.key_id, apartment_id: key.apartment });
    async function read() {
      const limits = await client.request(path), duration = limits.session_seconds ?? 60;
      if (!available()) return false;
      if (!Number.isInteger(duration) || duration < 1 || duration > 600 || (limits.unlimited != null && typeof limits.unlimited !== "boolean")) throw new Error("INVALID_LIMITS_RESPONSE");
      seconds.value = String(duration); unlimited.checked = limits.unlimited === true; seconds.disabled = unlimited.checked;
      seconds.setCustomValidity(""); summary.textContent = unlimited.checked ? "Безлимитный просмотр" : `${duration} с`; ready = true; return true;
    }
    const edit = iconButton("view", `Настроить просмотр: ${key.key_id}`, () => run(async () => {
      if (!available()) return;
      ready = false;
      if (await read()) { editor.hidden = false; edit.hidden = true; seconds.focus?.(); }
    })); edit.disabled = key.status === "revoked";
    const save = iconButton("approve", `Сохранить таймер: ${key.key_id}`, () => {}); save.type = "submit";
    const cancel = iconButton("reject", `Отменить таймер: ${key.key_id}`, () => { ready = false; editor.hidden = true; edit.hidden = false; });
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
    keySection.hidden = statsSection.hidden = limitBand.hidden = !manage;
    for (const control of ownerControls) control.hidden = !manage;
    const result = manage ? await client.request("api/remote/keys?" + subset(["key_id", "apartment_id"])) : { keys: [] };
    const active = await client.request("api/remote/sessions");
    const journal = await client.request("api/remote/events?" + query({ limit: "100", offset: String(offset) }));
    const stats = manage ? await client.request("api/remote/stats?" + subset(["key_id", "apartment_id", "since", "until"])) : {};
    const limits = manage ? await client.request("api/remote/limits?" + subset(["key_id", "apartment_id"])) : null;
    if (current !== epoch || !client.remoteAllowed) return;
    chosen.clear(); keys.replaceChildren(); sessions.replaceChildren(); events.replaceChildren(); statistics.replaceChildren();
    for (const key of result.keys) {
      const row = line(keys, ["", `${key.apartment} / № ${key.apartment_number}`, key.key_id, "", "", "", ""]), check = el("input"); check.type = "checkbox"; check.disabled = key.status === "revoked"; check.setAttribute("aria-label", `Выбрать ключ ${key.key_id}`);
      check.addEventListener("change", () => check.checked ? chosen.add(key.key_id) : chosen.delete(key.key_id)); row.children[0].append(check);
      for (const [index, permission, title] of [[3, "remote_open", "Удалённое открытие шлагбаума"], [4, "ble_gate", "Bluetooth: шлагбаум"], [5, "ble_wicket", "Bluetooth: калитка"]]) {
        const toggle = el("input"); toggle.type = "checkbox"; toggle.checked = key[permission] === true; toggle.disabled = key.status === "revoked"; toggle.setAttribute("aria-label", `${title}: ${key.key_id}`);
        toggle.addEventListener("change", () => run(async () => { if (!client.remoteManageAllowed) return; if (!await confirm("Изменить разрешение?", `${key.apartment}, QR № ${key.apartment_number}: ${title.toLowerCase()} ${toggle.checked ? "разрешить" : "запретить"}.`, "Сохранить", !toggle.checked)) { toggle.checked = !toggle.checked; return; } await client.request("api/remote/permissions", { body: { key_ids: [key.key_id], [permission]: toggle.checked } }); await load(); }, { mutation: true })); row.children[index].append(toggle);
      }
      keyViewLimits(row.children[6], key, current);
    }
    for (const session of active.sessions) {
      const row = line(sessions, [session.apartment_id, session.qr_number == null ? "Неизвестен" : `№ ${session.qr_number}`, session.session_id, time(session.started_at), ""]); row.children[1].title = session.key_id;
      if (manage) row.lastChild.append(iconButton("reject", "Завершить сеанс", () => run(async () => { if (!client.remoteManageAllowed || !await confirm("Завершить сеанс?", `${session.apartment_id}, QR № ${session.qr_number ?? "—"}`, "Завершить")) return; await client.request("api/remote/terminate", { body: { session_id: session.session_id } }); await load(); }, { mutation: true }), true));
    }
    const eventLabels = { connection: "Подключение", "connection.bytes": "Передача данных", "view.first_frame": "Первый кадр", "view.start": "Начало просмотра", "view.end": "Завершение просмотра", "admin.permissions": "Изменение разрешений", "admin.csv_export": "Экспорт журнала", "admin.terminate": "Завершение администратором", "admin.limits": "Изменение лимитов", "command.authorized": "Открытие разрешено", "command.denied": "Отказ открытия", "view.denied": "Отказ просмотра" };
    for (const event of journal.events) { const row = line(events, [time(event.at), event.apartment_id, event.qr_number == null ? "Неизвестен" : `№ ${event.qr_number}`, eventLabels[event.action] || event.action, event.outcome || ""]); row.children[2].title = event.key_id || ""; }
    const labels = { connections: "Подключения", first_frames: "Первые кадры", views: "Просмотры", commands: "Команды открытия", events: "События", active_sessions: "Текущие просмотры", denials: "Отказы", view_seconds: "Просмотр, секунд", bytes_sent: "Трафик, байт" };
    for (const [name, value] of Object.entries(stats)) if (typeof value === "number") statistics.append(el("p", `${labels[name] || name}: ${value}`));
    if (limits) { limitSummary.textContent = `Ключ: ${limits.key_seconds} / ${limits.key_limit} с; квартира: ${limits.apartment_seconds} / ${limits.apartment_limit} с; сеанс: ${limits.session_seconds} с`;
      for (const [name, input] of Object.entries(limitInputs)) input.value = limits[name]; }
    if (!active.sessions.length) line(sessions, ["Нет активных просмотров", "", "", "", ""]);
    if (!journal.events.length) line(events, ["Нет событий", "", "", "", ""]);
    previous.disabled = offset === 0; next.disabled = journal.events.length < 100;
  }
  const exportButton = iconButton("download", "Скачать журнал CSV", () => run(() => client.remoteManageAllowed ? download("api/remote/export.csv?" + query(), "remote-events.csv") : undefined)), ownerControls = [exportButton];
  actions.append(iconButton("reboot", "Обновить", () => run(load)), exportButton);
  const paging = el("div", null, "actions"), previous = el("button", "Предыдущие"), next = el("button", "Следующие");
  previous.type = next.type = "button"; previous.disabled = true;
  previous.addEventListener("click", () => run(async () => { offset = Math.max(0, offset - 100); await load(); }));
  next.addEventListener("click", () => run(async () => { offset += 100; await load(); })); paging.append(previous, next); view.append(paging);
  for (const [title, changes] of [["Разрешить удалённое открытие шлагбаума", { remote_open: true }], ["Снять удалённый доступ", { remote_open: false }], ["Разрешить Bluetooth шлагбаума", { ble_gate: true }], ["Запретить Bluetooth шлагбаума", { ble_gate: false }], ["Разрешить Bluetooth калитки", { ble_wicket: true }], ["Запретить Bluetooth калитки", { ble_wicket: false }]]) {
    const button = el("button", title); button.type = "button"; button.addEventListener("click", () => run(async () => { if (!client.remoteManageAllowed || !chosen.size || !await confirm(title + "?", `Ключей: ${chosen.size}`, "Сохранить")) return; await client.request("api/remote/permissions", { body: { key_ids: [...chosen], ...changes } }); await load(); }, { mutation: true })); actions.append(button); ownerControls.push(button);
  }
  form.addEventListener("submit", (event) => { event.preventDefault(); offset = 0; run(load); });
  scope.addEventListener("change", () => { scopeId.required = scope.value !== "global"; scopeId.disabled = scope.value === "global"; scopeId.value = scope.value === "key" ? fields.key_id.value : scope.value === "apartment" ? fields.apartment_id.value : ""; limitInputs.key_limit.parentNode.hidden = scope.value === "apartment"; limitInputs.apartment_limit.parentNode.hidden = scope.value === "key"; });
  scopeId.disabled = true;
  limitForm.addEventListener("submit", (event) => { event.preventDefault(); run(async () => {
    if (!client.remoteManageAllowed) return;
    const limits = Object.fromEntries(Object.entries(limitInputs).map(([name, input]) => [name, Number(input.value)]));
    if (scope.value === "key") delete limits.apartment_limit;
    if (scope.value === "apartment") delete limits.key_limit;
    if (!await confirm("Сохранить лимиты?", `Область: ${scope.selectedOptions[0].textContent} ${scopeId.value}`, "Сохранить", false)) return;
    await client.request("api/remote/limits", { body: { scope: scope.value, scope_id: scopeId.value.trim(), limits } }); await load();
  }, { mutation: true }); });
  tab.addEventListener("click", () => { if (!client.remoteAllowed) return; selectView("remote"); run(load); });
  return { clear() { epoch++; offset = 0; chosen.clear(); keys.replaceChildren(); sessions.replaceChildren(); events.replaceChildren(); statistics.replaceChildren(); limitSummary.textContent = ""; form.reset(); limitForm.reset(); view.hidden = true; tab.classList.remove("selected"); tab.removeAttribute("aria-current"); } };
}
