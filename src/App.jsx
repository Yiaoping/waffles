import { useEffect, useMemo, useState, useCallback } from "react";

const DEFAULT_PEOPLE = ["Yiao", "Eileen"];
const DEFAULT_ACTIONS = [
  { id: "breakfast", key: "breakfast", type: "meal", label: "Breakfast", icon: "🥣", accent: "honey" },
  { id: "lunch", key: "lunch", type: "meal", label: "Lunch", icon: "🥪", accent: "honey" },
  { id: "dinner", key: "dinner", type: "meal", label: "Dinner", icon: "🍖", accent: "honey" },
  { id: "walk", key: "walk", type: "walk", label: "Walk", icon: "🦮", accent: "sage" },
  { id: "pee", key: "pee", type: "potty", label: "Pee", icon: "💧", accent: "sky" },
  { id: "poop", key: "poop", type: "potty", label: "Poop", icon: "💩", accent: "clay" },
  { id: "treat", key: "treat", type: "extra", label: "Treat", icon: "🦴", accent: "honey" },
  { id: "play", key: "play", type: "extra", label: "Play", icon: "🎾", accent: "sage" },
];
const ACTION_TYPES = [
  { value: "meal", label: "Meal" },
  { value: "walk", label: "Walk" },
  { value: "potty", label: "Potty" },
  { value: "extra", label: "Extra" },
];
const ACCENT_OPTIONS = [
  { value: "honey", label: "Honey" },
  { value: "sage", label: "Sage" },
  { value: "sky", label: "Sky" },
  { value: "clay", label: "Clay" },
  { value: "rose", label: "Rose" },
];
const GOALS = { meals: 3, walks: 1, poops: 1 };
const storageClient = typeof window !== "undefined" && window.storage ? window.storage : {
  get: async (key) => ({ value: localStorage.getItem(key) }),
  set: async (key, value) => { localStorage.setItem(key, value); return true; },
};

const pad = (n) => String(n).padStart(2, "0");
const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const isSameDay = (a, b) => dateKey(a) === dateKey(b);
const prettyDate = (d) => {
  const today = new Date();
  const yest = new Date();
  yest.setDate(today.getDate() - 1);
  if (isSameDay(d, today)) return "Today";
  if (isSameDay(d, yest)) return "Yesterday";
  return d.toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
};
const prettyTime = (ts) =>
  new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const prettyHour = (ts) =>
  new Date(ts).toLocaleTimeString(undefined, { hour: "numeric", hour12: true });

function App() {
  const [me, setMe] = useState(DEFAULT_PEOPLE[0]);
  const [viewDate, setViewDate] = useState(new Date());
  const [entries, setEntries] = useState([]);
  const [actions, setActions] = useState(DEFAULT_ACTIONS);
  const [loading, setLoading] = useState(true);
  const [pulse, setPulse] = useState(null);
  const [personFilter, setPersonFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [note, setNote] = useState("");
  const [location, setLocation] = useState("");
  const [duration, setDuration] = useState("");
  const [newAction, setNewAction] = useState({ label: "", icon: "✨", type: "extra", accent: "honey" });
  const [showFilters, setShowFilters] = useState(false);
  const [showActions, setShowActions] = useState(false);

  const storageKey = `log:${dateKey(viewDate)}`;
  const actionConfigKey = "waffles:actions";

  useEffect(() => {
    (async () => {
      try {
        const whoami = await storageClient.get("whoami");
        if (whoami?.value && DEFAULT_PEOPLE.includes(whoami.value)) setMe(whoami.value);
      } catch (_) {}

      try {
        const actionsResult = await storageClient.get(actionConfigKey);
        if (actionsResult?.value) {
          const parsed = JSON.parse(actionsResult.value);
          if (Array.isArray(parsed) && parsed.length) setActions(parsed);
        }
      } catch (_) {}
    })();
  }, []);

  const loadDay = useCallback(async () => {
    setLoading(true);
    try {
      const result = await storageClient.get(storageKey);
      setEntries(result?.value ? JSON.parse(result.value) : []);
    } catch (_) {
      setEntries([]);
    } finally {
      setLoading(false);
    }
  }, [storageKey]);

  useEffect(() => {
    loadDay();
  }, [loadDay]);

  const persistEntries = async (next) => {
    setEntries(next);
    try {
      await storageClient.set(storageKey, JSON.stringify(next));
    } catch (_) {}
  };

  const persistActions = async (next) => {
    setActions(next);
    try {
      await storageClient.set(actionConfigKey, JSON.stringify(next));
    } catch (_) {}
  };

  const setWho = async (name) => {
    setMe(name);
    try {
      await storageClient.set("whoami", name);
    } catch (_) {}
  };

  const addEntry = (actionKey) => {
    const entry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      key: actionKey,
      by: me,
      ts: Date.now(),
      note: note.trim(),
      location: location.trim(),
      duration: duration.trim(),
    };
    persistEntries([entry, ...entries]);
    setPulse(actionKey);
    setTimeout(() => setPulse(null), 450);
  };

  const removeEntry = (id) => persistEntries(entries.filter((entry) => entry.id !== id));

  const clearDay = () => {
    if (window.confirm("Clear all entries for this day? This cannot be undone.")) {
      persistEntries([]);
    }
  };

  const addAction = () => {
    const label = newAction.label.trim();
    if (!label) return;
    const key = label.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
    const id = `${key}-${Date.now()}`;
    const nextAction = { id, key, label, icon: newAction.icon || "✨", type: newAction.type, accent: newAction.accent };
    persistActions([...actions, nextAction]);
    setNewAction({ label: "", icon: "✨", type: "extra", accent: "honey" });
  };

  const removeAction = (actionId) => persistActions(actions.filter((action) => action.id !== actionId));

  const moveAction = (actionId, direction) => {
    const index = actions.findIndex((action) => action.id === actionId);
    if (index < 0) return;
    const next = [...actions];
    const target = index + direction;
    if (target < 0 || target >= actions.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    persistActions(next);
  };

  const count = (key) => entries.filter((entry) => entry.key === key).length;
  const mealCount = count("breakfast") + count("lunch") + count("dinner");
  const walkCount = count("walk");
  const poopCount = count("poop");
  const peeCount = count("pee");

  const summary = [
    {
      label: "Meals",
      value: `${mealCount}/${GOALS.meals}`,
      icon: "🍽️",
      done: mealCount >= GOALS.meals,
      progress: Math.min(1, mealCount / GOALS.meals),
      goal: GOALS.meals,
    },
    {
      label: "Walks",
      value: `${walkCount}`,
      icon: "🦮",
      done: walkCount >= GOALS.walks,
      progress: Math.min(1, walkCount / GOALS.walks),
      goal: GOALS.walks,
    },
    {
      label: "Pees",
      value: `${peeCount}`,
      icon: "💧",
      done: false,
      progress: null,
    },
    {
      label: "Poops",
      value: `${poopCount}`,
      icon: "💩",
      done: poopCount >= GOALS.poops,
      progress: Math.min(1, poopCount / GOALS.poops),
      goal: GOALS.poops,
    },
  ];

  const atToday = isSameDay(viewDate, new Date());

  const filteredEntries = useMemo(() => {
    return entries.filter((entry) => {
      const type = actions.find((action) => action.key === entry.key)?.type || "other";
      const matchPerson = personFilter === "all" || entry.by === personFilter;
      const matchType =
        typeFilter === "all" ||
        (typeFilter === "meals" && type === "meal") ||
        (typeFilter === "potty" && type === "potty") ||
        (typeFilter === "walk" && type === "walk") ||
        (typeFilter === "extra" && type === "extra");
      const text = `${entry.note} ${entry.location} ${entry.duration} ${actions.find((a) => a.key === entry.key)?.label || entry.key}`.toLowerCase();
      const matchSearch = !search || text.includes(search.toLowerCase());
      return matchPerson && matchType && matchSearch;
    });
  }, [entries, personFilter, typeFilter, search, actions]);

  const groupedEntries = useMemo(() => {
    const groups = {};
    filteredEntries.forEach((entry) => {
      const hour = prettyHour(entry.ts);
      if (!groups[hour]) groups[hour] = [];
      groups[hour].push(entry);
    });
    return groups;
  }, [filteredEntries]);

  return (
    <div className="app-root">
      <header className="app-head">
        <div>
          <div className="app-mark">🐶</div>
          <h1>Waffles Tracker</h1>
          <p className="app-sub">Daily care log · shared between Yiao &amp; Eileen</p>
        </div>
        <div className="picker-row" role="group" aria-label="Select who is logging">
          {DEFAULT_PEOPLE.map((person) => (
            <button
              key={person}
              type="button"
              className={person === me ? "person-btn active" : "person-btn"}
              onClick={() => setWho(person)}
              aria-pressed={person === me}
            >
              {person}
            </button>
          ))}
        </div>
      </header>

      <div className="date-row">
        <button type="button" onClick={() => setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth(), viewDate.getDate() - 1))} aria-label="Previous day">
          ‹
        </button>
        <div className="date-label">{prettyDate(viewDate)}</div>
        <button type="button" onClick={() => setViewDate(new Date())} disabled={atToday} aria-label="Next day">
          ›
        </button>
      </div>

      <div className="summary-grid" role="list" aria-label="Daily summary">
        {summary.map((item) => (
          <section key={item.label} className={`stat-card${item.done ? " done" : ""}`}>
            <div className="stat-heading">
              <span className="stat-icon">{item.icon}</span>
              <div>
                <div className="stat-value">{item.value}</div>
                <div className="stat-label">{item.label}</div>
              </div>
            </div>
            {item.goal ? (
              <div className="progress-bar" aria-label={`${item.label} progress`}>
                <span style={{ width: `${item.progress * 100}%` }}></span>
              </div>
            ) : null}
            {item.done ? <div className="stat-chip">Complete</div> : null}
          </section>
        ))}
      </div>

      <section className="entry-form">
        <div className="action-grid" role="group" aria-label="Action buttons">
          {actions.map((action) => (
            <button
              key={action.id}
              type="button"
              className={`action-btn accent-${action.accent}${pulse === action.key ? " pulse" : ""}`}
              onClick={() => addEntry(action.key)}
              aria-label={`Log ${action.label}`}
            >
              <span className="action-icon">{action.icon}</span>
              <span>{action.label}</span>
            </button>
          ))}
        </div>
        <div className="entry-inputs">
          <label>
            Notes
            <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add note (optional)" />
          </label>
          <label>
            Location
            <input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Where?" />
          </label>
          <label>
            Duration
            <input value={duration} onChange={(event) => setDuration(event.target.value)} placeholder="e.g. 15 min" />
          </label>
        </div>
      </section>



      <section className="timeline" aria-live="polite">
        <h2 className="section-title">Timeline</h2>
        {loading ? (
          <div className="empty-state">Loading…</div>
        ) : filteredEntries.length === 0 ? (
          <div className="empty-state">
            <span className="empty-icon">🐾</span>
            No entries match this filter. Add one above or clear the search.
          </div>
        ) : (
          Object.entries(groupedEntries).map(([hour, items]) => (
            <div key={hour} className="hour-block">
              <div className="hour-header">{hour}</div>
              <div className="entry-list">
                {items.map((entry) => {
                  const action = actions.find((item) => item.key === entry.key) || { icon: "🐾", label: entry.key, accent: "honey" };
                  return (
                    <div key={entry.id} className="entry-row">
                      <div className="entry-icon">{action.icon}</div>
                      <div className="entry-main">
                        <div className="entry-title">{action.label}</div>
                        <div className="entry-meta">
                          <span className={`entry-tag${entry.by === "Eileen" ? " eileen" : ""}`}>{entry.by}</span>
                          {entry.note ? <span>{entry.note}</span> : null}
                          {entry.location ? <span>• {entry.location}</span> : null}
                          {entry.duration ? <span>• {entry.duration}</span> : null}
                        </div>
                      </div>
                      <div className="entry-right">
                        <span className="entry-time">{prettyTime(entry.ts)}</span>
                        <button type="button" className="entry-delete" onClick={() => removeEntry(entry.id)} aria-label={`Remove ${action.label} entry`}>×</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="timeline-controls">
        <button 
          type="button" 
          className="toggle-btn"
          onClick={() => setShowFilters(!showFilters)}
          aria-expanded={showFilters}
          aria-label="Toggle filters"
        >
          <span>{showFilters ? "▼" : "▶"}</span> Filters
        </button>
        {showFilters && (
          <>
            <div className="filters">
              <label>
                Person
                <select value={personFilter} onChange={(event) => setPersonFilter(event.target.value)}>
                  <option value="all">All</option>
                  {DEFAULT_PEOPLE.map((person) => (
                    <option key={person} value={person}>{person}</option>
                  ))}
                </select>
              </label>
              <label>
                Type
                <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)}>
                  <option value="all">All</option>
                  <option value="meals">Meals</option>
                  <option value="potty">Potty</option>
                  <option value="walk">Walks</option>
                  <option value="extra">Extras</option>
                </select>
              </label>
              <label className="search-box">
                Search
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter entries" />
              </label>
            </div>
            <button type="button" className="clear-btn" onClick={clearDay} aria-label="Clear today's entries">Clear day</button>
          </>
        )}
      </section>

      <section className="settings-section">
        <button 
          type="button" 
          className="toggle-btn"
          onClick={() => setShowActions(!showActions)}
          aria-expanded={showActions}
          aria-label="Toggle actions"
        >
          <span>{showActions ? "▼" : "▶"}</span> Actions
        </button>
        {showActions && (
          <>
            <div className="settings-header">
              <div>
                <p>Configure action buttons, reorder them, and choose icons or colors.</p>
              </div>
            </div>

            <div className="settings-grid">
          <div className="action-config-list">
            {actions.map((action, index) => (
              <div key={action.id} className="action-config-card">
                <div className="action-config-title">
                  <span className="action-config-icon">{action.icon}</span>
                  <div>
                    <strong>{action.label}</strong>
                    <div className="action-config-sub">{action.type}</div>
                  </div>
                </div>
                <div className="action-config-controls">
                  <button type="button" onClick={() => moveAction(action.id, -1)} disabled={index === 0} aria-label={`Move ${action.label} up`}>
                    ▲
                  </button>
                  <button type="button" onClick={() => moveAction(action.id, 1)} disabled={index === actions.length - 1} aria-label={`Move ${action.label} down`}>
                    ▼
                  </button>
                  <button type="button" className="delete-action" onClick={() => removeAction(action.id)} aria-label={`Remove ${action.label}`}>
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form className="new-action-form" onSubmit={(event) => event.preventDefault()}>
            <h3>Add a new action</h3>
            <label>
              Label
              <input
                value={newAction.label}
                onChange={(event) => setNewAction((prev) => ({ ...prev, label: event.target.value }))}
                placeholder="Action name"
              />
            </label>

            <label>
              Icon
              <input
                value={newAction.icon}
                onChange={(event) => setNewAction((prev) => ({ ...prev, icon: event.target.value }))}
                placeholder="Emoji or symbol"
              />
            </label>

            <label>
              Type
              <select
                value={newAction.type}
                onChange={(event) => setNewAction((prev) => ({ ...prev, type: event.target.value }))}
              >
                {ACTION_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </label>

            <label>
              Accent
              <select
                value={newAction.accent}
                onChange={(event) => setNewAction((prev) => ({ ...prev, accent: event.target.value }))}
              >
                {ACCENT_OPTIONS.map((accent) => (
                  <option key={accent.value} value={accent.value}>{accent.label}</option>
                ))}
              </select>
            </label>

            <button type="button" className="add-action-btn" onClick={addAction} aria-label="Add custom action">
              Add action
            </button>
          </form>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

export default App;
