let detailsSequence = 0;

const numeric = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const cameraName = (camera) => ({ main: "Обзорная", plate: "Номер автомобиля" })[camera] || "Другая камера";
const resultName = (value, labels) => value ? labels[value] || (value === "active" ? "Идёт просмотр" : "Другой результат") : "—";

export function renderRanking(container, rows, { el, duration, number, editLimit }) {
  const wrap = el("div", null, "table-wrap"), table = el("table", null, "ranking-table");
  const head = el("thead"), header = el("tr"), body = el("tbody");
  const columns = [
    { label: "Квартира / QR" },
    { label: "Время видео", key: "view_seconds", format: (row) => duration(row.view_seconds) },
    { label: "Сеансы", key: "views", format: (row) => number(numeric(row.views)) },
    { label: "Разрешённые команды открытия", key: "commands", format: (row) => number(numeric(row.commands)) },
    { label: "Лимит в сутки", key: "key_limit", value: (row) => row.unlimited ? Infinity : numeric(row.key_limit) },
  ];
  let sortKey = "view_seconds", direction = "descending";
  const headings = [];
  for (const column of columns) {
    const th = el("th"); th.scope = "col";
    if (column.key) {
      const button = el("button", column.label, "ranking-sort"); button.type = "button";
      button.addEventListener("click", () => {
        direction = sortKey === column.key && direction === "descending" ? "ascending" : "descending";
        sortKey = column.key; draw();
      });
      th.append(button);
      headings.push({ th, button, column });
    } else th.textContent = column.label;
    header.append(th);
  }
  function draw() {
    for (const { th, button, column } of headings) {
      const active = column.key === sortKey;
      if (active) th.setAttribute("aria-sort", direction); else th.removeAttribute("aria-sort");
      button.dataset.direction = active ? direction : "none";
      const next = active && direction === "descending" ? "возрастанию" : "убыванию";
      button.setAttribute("aria-label", `${column.label}: сортировать по ${next}`);
    }
    const column = columns.find((item) => item.key === sortKey);
    const value = column.value || ((row) => numeric(row[sortKey]));
    const sorted = [...rows].sort((a, b) => {
      const left = value(a), right = value(b);
      return (left < right ? -1 : left > right ? 1 : 0) * (direction === "ascending" ? 1 : -1);
    });
    body.replaceChildren();
    for (const row of sorted) {
      const tr = el("tr"), identity = el("th", `${row.apartment_id || "—"} / QR ${row.qr_number == null ? "неизвестен" : `№ ${row.qr_number}`}`);
      identity.scope = "row"; identity.dataset.label = columns[0].label; tr.append(identity);
      for (const item of columns.slice(1)) {
        const cell = el("td"); cell.dataset.label = item.label;
        if (item.key === "key_limit") {
          const label = row.unlimited ? "Безлимит" : row.key_limit == null ? "Не задан" : duration(row.key_limit);
          const button = el("button", label, "ranking-limit"); button.type = "button";
          button.setAttribute("aria-label", `Изменить суточный лимит: ${row.apartment_id || "квартира неизвестна"}, QR № ${row.qr_number ?? "неизвестен"}, ${label}`);
          button.addEventListener("click", () => editLimit(row.key_id)); cell.append(button);
        } else cell.textContent = item.format(row);
        tr.append(cell);
      }
      body.append(tr);
    }
    if (!sorted.length) {
      const row = el("tr"), cell = el("td", "Нет просмотров за выбранный период", "empty"); cell.colSpan = 5; row.append(cell); body.append(row);
    }
  }
  head.append(header); table.append(head, body); wrap.append(table); container.replaceChildren(wrap); draw();
}

export function renderJournal(tbody, entries, { el, duration, time, eventLabels, outcomeLabels, fetchEvents }) {
  tbody.replaceChildren();
  const actionName = (event) => eventLabels[event.action] || "Другое событие";
  function summary(event) {
    const parts = [];
    if (event.view_seconds != null) parts.push(`Длительность: ${duration(event.view_seconds)}`);
    const cameras = event.cameras || (event.details?.camera ? [event.details.camera] : []);
    if (cameras.length) parts.push(`Камеры: ${[...new Set(cameras.map(cameraName))].join(", ")}`);
    if (event.commands != null) parts.push(`Разрешённые команды открытия: ${numeric(event.commands)}`);
    if (event.command_outcome) parts.push(`Команда открытия: ${resultName(event.command_outcome, outcomeLabels)}`);
    return parts.join(" · ");
  }
  for (const entry of entries) {
    const session = entry.action === "session", row = el("tr", null, "journal-entry");
    const cells = [time(entry.at), entry.apartment_id || "—", entry.qr_number == null ? "Неизвестен" : `№ ${entry.qr_number}`].map((value) => el("td", value));
    const action = el("td"), result = el("td", resultName(entry.outcome, outcomeLabels));
    const button = el("button", session ? "Просмотр видео" : actionName(entry), "journal-toggle"); button.type = "button";
    const detailRow = el("tr", null, "journal-details"), detailCell = el("td"); detailCell.colSpan = 5;
    const panel = el("div", null, "journal-detail-content"); panel.id = `journal-details-${++detailsSequence}`;
    button.setAttribute("aria-controls", panel.id); button.setAttribute("aria-expanded", "false");
    detailRow.hidden = true;
    const description = summary(entry);
    if (description) action.append(el("span", description, "journal-summary"));
    action.append(button);
    row.append(...cells, action, result); panel.append(el("p", description || "Дополнительных сведений нет", "journal-detail-summary"));
    const list = el("ol", null, "journal-events"), status = el("p", "", "journal-load-status"), more = el("button", "Ещё события", "journal-more");
    status.setAttribute("role", "status"); more.type = "button"; more.hidden = true;
    let loaded = false, loading = false, offset = 0, failed = false;
    async function load() {
      if (loading) return;
      loading = true; failed = false; more.disabled = true; more.hidden = false;
      status.textContent = "Загрузка событий…"; panel.setAttribute("aria-busy", "true");
      try {
        const events = await fetchEvents(entry.session_id, offset);
        if (!Array.isArray(events)) throw new Error("INVALID_EVENTS_RESPONSE");
        for (const event of events.slice(0, 20)) {
          const item = el("li"), title = el("span", `${time(event.at)} · ${actionName(event)} · ${resultName(event.outcome, outcomeLabels)}`, "journal-event-title");
          item.append(title);
          const details = summary(event); if (details) item.append(el("span", details, "journal-event-summary"));
          list.append(item);
        }
        offset += Math.min(events.length, 20); loaded = true;
        status.textContent = offset ? `Загружено событий: ${offset}` : "Нет технических событий";
        more.textContent = "Ещё события"; more.hidden = events.length <= 20;
      } catch {
        failed = true; status.textContent = "Не удалось загрузить события. Повторите попытку.";
        more.textContent = "Повторить"; more.hidden = false;
      } finally {
        loading = false; more.disabled = false; panel.removeAttribute("aria-busy");
      }
    }
    if (session) { panel.append(list, status, more); more.addEventListener("click", load); }
    else panel.append(el("p", `Результат: ${resultName(entry.outcome, outcomeLabels)}`));
    detailCell.append(panel); detailRow.append(detailCell); tbody.append(row, detailRow);
    button.addEventListener("click", () => {
      detailRow.hidden = !detailRow.hidden;
      button.setAttribute("aria-expanded", String(!detailRow.hidden));
      if (session && !detailRow.hidden && !loaded && !failed) return load();
    });
  }
  if (!entries.length) {
    const row = el("tr"), cell = el("td", "Нет событий за выбранный период", "empty"); cell.colSpan = 5; row.append(cell); tbody.append(row);
  }
}
