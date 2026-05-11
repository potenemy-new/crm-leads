import { useState, useEffect } from "react";

const SHEETS_URL = "https://script.google.com/macros/s/AKfycbwzuRwHrqgA69_cnNWpE9CkvqcPUknrllHgrbQTindxSd4KsQBy2okdE1EnL1EBY1A/exec";

const STATUSES = ["Новый", "В работе", "Переговоры", "Закрыт", "Отказ"];
const TYPES = ["Оптовик", "Розница"];

const STATUS_COLORS = {
  "Новый":      { bg: "#E8F4FD", text: "#1A6FA8", dot: "#2196F3" },
  "В работе":   { bg: "#FFF8E1", text: "#8B6500", dot: "#FFC107" },
  "Переговоры": { bg: "#F3E5F5", text: "#6A1B9A", dot: "#9C27B0" },
  "Закрыт":     { bg: "#E8F5E9", text: "#2E7D32", dot: "#4CAF50" },
  "Отказ":      { bg: "#FFEBEE", text: "#C62828", dot: "#F44336" },
};

const TYPE_COLORS = {
  "Оптовик": { bg: "#E3F2FD", text: "#0D47A1" },
  "Розница": { bg: "#FCE4EC", text: "#880E4F" },
};

const emptyForm = { name: "", phone: "", type: "Розница", status: "Новый", comment: "" };

async function sheetsRequest(body) {
  const res = await fetch(SHEETS_URL, {
    method: "POST",
    mode: "no-cors",
    headers: { "Content-Type": "text/plain" },
    body: JSON.stringify(body),
  });
  return res;
}

async function sheetsLoad() {
  const res = await fetch(SHEETS_URL + "?action=load");
  return res.json();
}

export default function App() {
  const [leads, setLeads] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState("idle");
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("Все");
  const [filterType, setFilterType] = useState("Все");
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [detailId, setDetailId] = useState(null);

  useEffect(() => {
    sheetsLoad()
      .then(data => {
        if (data.ok && Array.isArray(data.leads)) setLeads(data.leads);
      })
      .catch(console.error)
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (!loaded) return;
    setSyncStatus("saving");
    sheetsRequest({ action: "save", leads })
      .then(() => { setSyncStatus("saved"); setTimeout(() => setSyncStatus("idle"), 2000); })
      .catch(() => { setSyncStatus("error"); setTimeout(() => setSyncStatus("idle"), 3000); });
  }, [leads, loaded]);

  const filtered = leads.filter(l => {
    const q = search.toLowerCase();
    const matchSearch = !q || l.name.toLowerCase().includes(q) || l.phone.includes(q);
    const matchStatus = filterStatus === "Все" || l.status === filterStatus;
    const matchType = filterType === "Все" || l.type === filterType;
    return matchSearch && matchStatus && matchType;
  });

  const counts = STATUSES.reduce((acc, s) => ({ ...acc, [s]: leads.filter(l => l.status === s).length }), {});

  function openAdd() { setForm(emptyForm); setEditId(null); setShowForm(true); setDetailId(null); }
  function openEdit(lead) { setForm({ name: lead.name, phone: lead.phone, type: lead.type, status: lead.status, comment: lead.comment }); setEditId(lead.id); setShowForm(true); setDetailId(null); }

  function saveForm() {
    if (!form.name.trim()) return;
    if (editId) {
      setLeads(leads.map(l => l.id === editId ? { ...l, ...form } : l));
    } else {
      setLeads([...leads, { ...form, id: Date.now(), createdAt: new Date().toISOString().slice(0, 10) }]);
    }
    setShowForm(false); setEditId(null);
  }

  function deleteLead(id) { setLeads(leads.filter(l => l.id !== id)); setDeleteConfirm(null); setDetailId(null); }

  const detail = leads.find(l => l.id === detailId);

  const syncLabel = {
    idle:   null,
    saving: { text: "⏳ Сохраняю...",         color: "#C9A84C" },
    saved:  { text: "✅ Сохранено в Sheets",   color: "#4CAF50" },
    error:  { text: "❌ Ошибка синхронизации", color: "#F44336" },
  }[syncStatus];

  if (!loaded) return (
    <div style={{ fontFamily: "Georgia, serif", minHeight: "100vh", background: "#F7F5F2", display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ textAlign: "center", color: "#888" }}>
        <div style={{ fontSize: 32, marginBottom: 12 }}>⏳</div>
        <div>Загрузка из Google Sheets...</div>
      </div>
    </div>
  );

  return (
    <div style={{ fontFamily: "Georgia, serif", minHeight: "100vh", background: "#F7F5F2", color: "#1C1C1C" }}>

      {/* Header */}
      <div style={{ background: "#1C1C1C", padding: "20px 28px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <div style={{ color: "#C9A84C", fontSize: 11, letterSpacing: 4, textTransform: "uppercase", marginBottom: 4 }}>Система управления</div>
          <div style={{ color: "#fff", fontSize: 22, fontWeight: "bold" }}>CRM · Лиды</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          {syncLabel && <div style={{ fontSize: 12, color: syncLabel.color }}>{syncLabel.text}</div>}
          <button onClick={openAdd} style={{ background: "#C9A84C", color: "#1C1C1C", border: "none", borderRadius: 6, padding: "10px 20px", fontWeight: "bold", fontSize: 13, cursor: "pointer" }}>
            + Новый лид
          </button>
        </div>
      </div>

      {/* Stats */}
      <div style={{ display: "flex", gap: 10, padding: "16px 28px", overflowX: "auto" }}>
        {STATUSES.map(s => (
          <div key={s} onClick={() => setFilterStatus(filterStatus === s ? "Все" : s)}
            style={{ background: filterStatus === s ? STATUS_COLORS[s].bg : "#fff", border: `2px solid ${filterStatus === s ? STATUS_COLORS[s].dot : "#E8E4DE"}`, borderRadius: 10, padding: "10px 16px", cursor: "pointer", minWidth: 90, textAlign: "center" }}>
            <div style={{ fontSize: 22, fontWeight: "bold", color: STATUS_COLORS[s].dot }}>{counts[s]}</div>
            <div style={{ fontSize: 11, color: "#666", marginTop: 2 }}>{s}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: "flex", gap: 10, padding: "0 28px 16px", flexWrap: "wrap", alignItems: "center" }}>
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍  Поиск..."
          style={{ flex: 1, minWidth: 200, padding: "9px 14px", border: "1.5px solid #DDD9D0", borderRadius: 8, fontSize: 13, background: "#fff", outline: "none" }} />
        <select value={filterType} onChange={e => setFilterType(e.target.value)}
          style={{ padding: "9px 14px", border: "1.5px solid #DDD9D0", borderRadius: 8, fontSize: 13, background: "#fff", cursor: "pointer" }}>
          <option>Все</option>
          {TYPES.map(t => <option key={t}>{t}</option>)}
        </select>
        <div style={{ fontSize: 13, color: "#999" }}>{filtered.length} лид{filtered.length !== 1 ? "ов" : ""}</div>
      </div>

      {/* Table */}
      <div style={{ padding: "0 28px 32px" }}>
        <div style={{ background: "#fff", borderRadius: 12, border: "1px solid #E8E4DE", overflow: "hidden" }}>
          <div style={{ display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr", background: "#F2EFE9", padding: "10px 18px", borderBottom: "1px solid #E8E4DE" }}>
            {["Имя", "Телефон", "Тип", "Статус", "Действия"].map(h => (
              <div key={h} style={{ fontSize: 11, fontWeight: "bold", letterSpacing: 1, color: "#888", textTransform: "uppercase" }}>{h}</div>
            ))}
          </div>
          {filtered.length === 0 && <div style={{ padding: 40, textAlign: "center", color: "#BBB", fontSize: 14 }}>Лиды не найдены</div>}
          {filtered.map((lead, i) => (
            <div key={lead.id} onClick={() => setDetailId(lead.id === detailId ? null : lead.id)}
              style={{ display: "grid", gridTemplateColumns: "2fr 1.5fr 1fr 1fr 1fr", padding: "13px 18px", borderBottom: i < filtered.length - 1 ? "1px solid #F0EDE6" : "none", background: detailId === lead.id ? "#FFFDF7" : "transparent", cursor: "pointer" }}>
              <div>
                <div style={{ fontWeight: "bold", fontSize: 14 }}>{lead.name}</div>
                <div style={{ fontSize: 11, color: "#BBB", marginTop: 2 }}>{lead.createdAt}</div>
              </div>
              <div style={{ fontSize: 13, color: "#444", alignSelf: "center" }}>{lead.phone}</div>
              <div style={{ alignSelf: "center" }}>
                <span style={{ background: TYPE_COLORS[lead.type]?.bg || "#eee", color: TYPE_COLORS[lead.type]?.text || "#333", borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: "bold" }}>{lead.type}</span>
              </div>
              <div style={{ alignSelf: "center" }}>
                <span style={{ background: STATUS_COLORS[lead.status]?.bg || "#eee", color: STATUS_COLORS[lead.status]?.text || "#333", borderRadius: 20, padding: "3px 10px", fontSize: 11, fontWeight: "bold" }}>{lead.status}</span>
              </div>
              <div style={{ display: "flex", gap: 6, alignSelf: "center" }} onClick={e => e.stopPropagation()}>
                <button onClick={() => openEdit(lead)} style={{ background: "#F2EFE9", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 12, cursor: "pointer" }}>✏️</button>
                <button onClick={() => setDeleteConfirm(lead.id)} style={{ background: "#FFF0F0", border: "none", borderRadius: 6, padding: "5px 10px", fontSize: 12, cursor: "pointer" }}>🗑️</button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Detail Panel */}
      {detail && (
        <div style={{ position: "fixed", right: 0, top: 0, bottom: 0, width: 320, background: "#fff", boxShadow: "-4px 0 24px rgba(0,0,0,0.12)", zIndex: 100, padding: 28, overflowY: "auto" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
            <div style={{ fontSize: 16, fontWeight: "bold" }}>Карточка лида</div>
            <button onClick={() => setDetailId(null)} style={{ background: "none", border: "none", fontSize: 20, cursor: "pointer", color: "#999" }}>×</button>
          </div>
          <div style={{ fontSize: 20, fontWeight: "bold", marginBottom: 16 }}>{detail.name}</div>
          <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
            <span style={{ background: TYPE_COLORS[detail.type]?.bg, color: TYPE_COLORS[detail.type]?.text, borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: "bold" }}>{detail.type}</span>
            <span style={{ background: STATUS_COLORS[detail.status]?.bg, color: STATUS_COLORS[detail.status]?.text, borderRadius: 20, padding: "4px 12px", fontSize: 12, fontWeight: "bold" }}>{detail.status}</span>
          </div>
          {[["📞 Телефон", detail.phone], ["📅 Добавлен", detail.createdAt]].map(([label, val]) => val ? (
            <div key={label} style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 11, color: "#AAA", marginBottom: 3 }}>{label}</div>
              <div style={{ fontSize: 14 }}>{val}</div>
            </div>
          ) : null)}
          {detail.comment && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 11, color: "#AAA", marginBottom: 3 }}>💬 Комментарий</div>
              <div style={{ fontSize: 13, background: "#F7F5F2", borderRadius: 8, padding: 12 }}>{detail.comment}</div>
            </div>
          )}
          <div style={{ marginTop: 20 }}>
            <div style={{ fontSize: 11, color: "#AAA", marginBottom: 8 }}>Сменить статус</div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {STATUSES.map(s => (
                <button key={s} onClick={() => setLeads(leads.map(l => l.id === detail.id ? { ...l, status: s } : l))}
                  style={{ background: detail.status === s ? STATUS_COLORS[s].bg : "#F2EFE9", color: detail.status === s ? STATUS_COLORS[s].text : "#555", border: `1.5px solid ${detail.status === s ? STATUS_COLORS[s].dot : "transparent"}`, borderRadius: 20, padding: "4px 12px", fontSize: 11, cursor: "pointer", fontWeight: detail.status === s ? "bold" : "normal" }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div style={{ marginTop: 24 }}>
            <button onClick={() => openEdit(detail)} style={{ width: "100%", background: "#1C1C1C", color: "#fff", border: "none", borderRadius: 8, padding: "10px", fontSize: 13, cursor: "pointer" }}>Редактировать</button>
          </div>
        </div>
      )}

      {/* Form Modal */}
      {showForm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", borderRadius: 14, padding: 28, width: 420, maxWidth: "95vw", maxHeight: "90vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
            <div style={{ fontSize: 18, fontWeight: "bold", marginBottom: 20 }}>{editId ? "Редактировать лид" : "Новый лид"}</div>
            {[["Имя *", "name", "text"], ["Телефон", "phone", "tel"]].map(([label, key, type]) => (
              <div key={key} style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 12, color: "#888", marginBottom: 4 }}>{label}</div>
                <input type={type} value={form[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}
                  style={{ width: "100%", padding: "9px 12px", border: "1.5px solid #DDD", borderRadius: 8, fontSize: 14, boxSizing: "border-box", outline: "none" }} />
              </div>
            ))}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 14 }}>
              <div>
                <div style={{ fontSize: 12, color: "#888", marginBottom: 4 }}>Тип</div>
                <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}
                  style={{ width: "100%", padding: "9px 12px", border: "1.5px solid #DDD", borderRadius: 8, fontSize: 14, background: "#fff" }}>
                  {TYPES.map(t => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div>
                <div style={{ fontSize: 12, color: "#888", marginBottom: 4 }}>Статус</div>
                <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}
                  style={{ width: "100%", padding: "9px 12px", border: "1.5px solid #DDD", borderRadius: 8, fontSize: 14, background: "#fff" }}>
                  {STATUSES.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12, color: "#888", marginBottom: 4 }}>Комментарий</div>
              <textarea value={form.comment} onChange={e => setForm({ ...form, comment: e.target.value })} rows={3}
                style={{ width: "100%", padding: "9px 12px", border: "1.5px solid #DDD", borderRadius: 8, fontSize: 14, resize: "vertical", boxSizing: "border-box", outline: "none" }} />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => { setShowForm(false); setEditId(null); }} style={{ flex: 1, background: "#F2EFE9", border: "none", borderRadius: 8, padding: 12, fontSize: 14, cursor: "pointer" }}>Отмена</button>
              <button onClick={saveForm} style={{ flex: 2, background: "#1C1C1C", color: "#fff", border: "none", borderRadius: 8, padding: 12, fontSize: 14, cursor: "pointer", fontWeight: "bold" }}>
                {editId ? "Сохранить" : "Добавить лид"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirm */}
      {deleteConfirm && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 300, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <div style={{ background: "#fff", borderRadius: 14, padding: 28, width: 320, textAlign: "center", boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
            <div style={{ fontSize: 32, marginBottom: 12 }}>🗑️</div>
            <div style={{ fontSize: 16, fontWeight: "bold", marginBottom: 8 }}>Удалить лид?</div>
            <div style={{ fontSize: 13, color: "#888", marginBottom: 20 }}>Это действие нельзя отменить</div>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={() => setDeleteConfirm(null)} style={{ flex: 1, background: "#F2EFE9", border: "none", borderRadius: 8, padding: 12, cursor: "pointer" }}>Отмена</button>
              <button onClick={() => deleteLead(deleteConfirm)} style={{ flex: 1, background: "#F44336", color: "#fff", border: "none", borderRadius: 8, padding: 12, cursor: "pointer", fontWeight: "bold" }}>Удалить</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
