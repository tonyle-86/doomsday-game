import React, { useState, useEffect } from "react";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const MIN_YEAR = 1500;
const MAX_YEAR = 2500;
const CURRENT_YEAR = new Date().getFullYear();
const BEST_STREAK_KEY = "bestStreak";

const CENTURIES = [];
for (let start = 1500; start <= 2400; start += 100) {
  CENTURIES.push({
    key: `century-${start}`,
    label: `${start}s (${start}–${start + 99})`,
    startYear: start,
    endYear: start + 99,
  });
}

const OPTIONS = [
  {
    key: "current-year",
    label: `This year (${CURRENT_YEAR})`,
    startYear: CURRENT_YEAR,
    endYear: CURRENT_YEAR,
  },
  ...CENTURIES,
  {
    key: "custom-year",
    label: "Choose a year…",
    startYear: CURRENT_YEAR,
    endYear: CURRENT_YEAR,
  },
  {
    key: "specific-date",
    label: "Specific date…",
    startYear: CURRENT_YEAR,
    endYear: CURRENT_YEAR,
  },
];

function pad(n) {
  return String(n).padStart(2, "0");
}

function toInputValue(date) {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function formatDateInput(raw) {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  const day = digits.slice(0, 2);
  const month = digits.slice(2, 4);
  const year = digits.slice(4, 8);
  let out = day;
  if (digits.length > 2) out += "/" + month;
  if (digits.length > 4) out += "/" + year;
  return out;
}

function parseDateString(value) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) return null;
  const d = Number(match[1]);
  const m = Number(match[2]);
  const y = Number(match[3]);
  if (y < MIN_YEAR || y > MAX_YEAR) return null;
  if (m < 1 || m > 12) return null;
  if (d < 1 || d > 31) return null;
  const date = new Date(y, m - 1, d);
  if (
    date.getFullYear() !== y ||
    date.getMonth() !== m - 1 ||
    date.getDate() !== d
  ) {
    return null;
  }
  return date;
}

function randomDateInRange(startYear, endYear) {
  const start = new Date(startYear, 0, 1).getTime();
  const end = new Date(endYear, 11, 31).getTime();
  const randomTime = start + Math.random() * (end - start);
  const d = new Date(randomTime);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatDate(date) {
  return date.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

// --- Persistence helpers (localStorage primary, cookie fallback) ---
function readCookie(name) {
  if (typeof document === "undefined") return null;
  const prefix = name + "=";
  for (let part of document.cookie.split(";")) {
    part = part.trim();
    if (part.startsWith(prefix)) {
      return decodeURIComponent(part.slice(prefix.length));
    }
  }
  return null;
}

function writeCookie(name, value, days) {
  if (typeof document === "undefined") return;
  const expires = new Date(Date.now() + days * 864e5).toUTCString();
  document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
}

function loadBestStreak() {
  let raw = null;
  try {
    if (typeof localStorage !== "undefined") {
      raw = localStorage.getItem(BEST_STREAK_KEY);
    }
  } catch (e) {
    // ignore storage access errors
  }
  if (raw == null) {
    raw = readCookie(BEST_STREAK_KEY);
  }
  const n = Number(raw);
  return raw !== null && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}

function saveBestStreak(value) {
  try {
    if (typeof localStorage !== "undefined") {
      localStorage.setItem(BEST_STREAK_KEY, String(value));
    }
  } catch (e) {
    // ignore storage access errors
  }
  writeCookie(BEST_STREAK_KEY, value, 365);
}

export default function DayGuessingGame() {
  const [optionIndex, setOptionIndex] = useState(0);
  const [customYear, setCustomYear] = useState(CURRENT_YEAR);
  const [specificDateText, setSpecificDateText] = useState(() =>
    toInputValue(new Date())
  );
  const [specificDateError, setSpecificDateError] = useState("");
  const [specificDate, setSpecificDate] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate());
  });
  const [currentDate, setCurrentDate] = useState(() =>
    randomDateInRange(CURRENT_YEAR, CURRENT_YEAR)
  );
  const [feedback, setFeedback] = useState(null);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [answered, setAnswered] = useState(false);

  // Load persisted best streak after mount (safe for SSR/hydration)
  useEffect(() => {
    const stored = loadBestStreak();
    setBestStreak((prev) => Math.max(prev, stored));
  }, []);

  const correctDay = DAYS[currentDate.getDay()];
  const selectedKey = OPTIONS[optionIndex].key;
  const isCustomYear = selectedKey === "custom-year";
  const isSpecificDate = selectedKey === "specific-date";

  function handleOptionChange(e) {
    const idx = Number(e.target.value);
    setOptionIndex(idx);
    const opt = OPTIONS[idx];

    if (opt.key === "custom-year") {
      setCurrentDate(randomDateInRange(customYear, customYear));
    } else if (opt.key === "specific-date") {
      setCurrentDate(specificDate);
    } else {
      setCurrentDate(randomDateInRange(opt.startYear, opt.endYear));
    }
    setSpecificDateError("");
    setFeedback(null);
    setAnswered(false);
  }

  function handleYearChange(e) {
    const raw = Number(e.target.value);
    if (Number.isNaN(raw)) return;
    const clamped = Math.min(MAX_YEAR, Math.max(MIN_YEAR, Math.floor(raw)));
    setCustomYear(clamped);
    setCurrentDate(randomDateInRange(clamped, clamped));
    setFeedback(null);
    setAnswered(false);
  }

  function handleSpecificDateChange(e) {
    const formatted = formatDateInput(e.target.value);
    setSpecificDateText(formatted);

    if (formatted.length < 10) {
      setSpecificDateError("");
      return;
    }

    const parsed = parseDateString(formatted);
    if (!parsed) {
      setSpecificDateError(`Use DD/MM/YYYY, year ${MIN_YEAR}–${MAX_YEAR}.`);
      return;
    }
    setSpecificDateError("");
    setSpecificDate(parsed);
    setCurrentDate(parsed);
    setFeedback(null);
    setAnswered(false);
  }

  function handleGuess(day) {
    if (answered) return;
    const isCorrect = day === correctDay;
    setAnswered(true);

    if (isCorrect) {
      setFeedback("correct");
      const newStreak = streak + 1;
      setStreak(newStreak);
      if (newStreak > bestStreak) {
        setBestStreak(newStreak);
        saveBestStreak(newStreak);
      }
    } else {
      setFeedback("wrong");
      setStreak(0);
    }
  }

  function nextDate() {
    if (isSpecificDate) {
      setFeedback(null);
      setAnswered(false);
      return;
    }
    const opt = OPTIONS[optionIndex];
    if (isCustomYear) {
      setCurrentDate(randomDateInRange(customYear, customYear));
    } else {
      setCurrentDate(randomDateInRange(opt.startYear, opt.endYear));
    }
    setFeedback(null);
    setAnswered(false);
  }

  return (
    <div style={styles.page}>
      <style>{globalCss}</style>

      <div style={styles.container}>
        <header style={styles.header}>
          <img src={`${process.env.PUBLIC_URL}/images/logo.png`} alt='Doomsday logo' width='100px'/>
        </header>

        <div style={styles.controls}>
          <div style={styles.field}>
            <label htmlFor="range" style={styles.label}>§
              Range
            </label>
            <select
              id="range"
              value={optionIndex}
              onChange={handleOptionChange}
              style={styles.select}
            >
              {OPTIONS.map((opt, i) => (
                <option key={opt.key} value={i}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {isCustomYear && (
            <div style={styles.field}>
              <label htmlFor="year" style={styles.label}>
                Year
              </label>
              <input
                id="year"
                type="number"
                min={MIN_YEAR}
                max={MAX_YEAR}
                value={customYear}
                onChange={handleYearChange}
                style={styles.input}
              />
            </div>
          )}

          {isSpecificDate && (
            <div style={styles.field}>
              <label htmlFor="specificDate" style={styles.label}>
                Date
              </label>
              <input
                id="specificDate"
                type="text"
                inputMode="numeric"
                placeholder="DD/MM/YYYY"
                value={specificDateText}
                onChange={handleSpecificDateChange}
                style={{
                  ...styles.input,
                  ...(specificDateError ? styles.inputError : {}),
                }}
              />
              {specificDateError && (
                <p style={styles.errorText}>{specificDateError}</p>
              )}
            </div>
          )}
        </div>

        <div style={styles.scoreboard}>
          <div style={styles.scoreCard}>
            <span style={styles.scoreLabel}>Streak</span>
            <span style={styles.scoreValue}>{streak}</span>
          </div>
          <div style={styles.scoreCard}>
            <span style={styles.scoreLabel}>Best</span>
            <span style={styles.scoreValue}>{bestStreak}</span>
          </div>
        </div>

        <div style={styles.dateCard}>
          <p style={styles.prompt}>What day of the week is</p>
          <h2 style={styles.date}>{formatDate(currentDate)}</h2>
        </div>

        <div style={styles.grid}>
          {DAYS.map((day) => (
            <button
              key={day}
              style={styles.button}
              onClick={() => handleGuess(day)}
              disabled={answered}
              className={answered ? "" : "day-btn"}
            >
              {day}
            </button>
          ))}
        </div>
      </div>

      {answered && (
        <div style={styles.modalOverlay} className="game-modal-overlay">
          <div style={styles.modal} className="game-modal">
            {feedback === "correct" ? (
              <p style={styles.correctText} className="game-correct-text">
                Correct — it's a {correctDay}.
              </p>
            ) : (
              <p style={styles.wrongText} className="game-wrong-text">
                Not quite — it's a {correctDay}.
              </p>
            )}

            <button
              style={styles.nextBtn}
              onClick={nextDate}
              className="next-btn game-next-btn"
            >
              {isSpecificDate ? "Play Again" : "Next Date →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const BG = "#161616";
const SURFACE = "#1f1f1f";
const SURFACE_2 = "#262626";
const BORDER = "#333333";
const TEXT = "#ececec";
const MUTED = "#9a9a9a";
const ACCENT = "#6c8cff";
const CORRECT = "#3ddc84";
const WRONG = "#ff6b6b";

const globalCss = `
  * { box-sizing: border-box; }
  html, body { margin: 0; }
  select option { background: ${SURFACE_2}; color: ${TEXT}; }
  .day-btn:hover:not(:disabled) {
    background: ${SURFACE_2} !important;
    border-color: ${ACCENT} !important;
    transform: translateY(-1px);
  }
  .day-btn:active:not(:disabled) { transform: translateY(0); }
  .next-btn:hover { filter: brightness(1.1); }
  input:focus, select:focus {
    outline: none;
    border-color: ${ACCENT} !important;
    box-shadow: 0 0 0 3px rgba(108,140,255,0.25);
  }

  @keyframes modalFadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
  }
  @keyframes modalPopIn {
    from { opacity: 0; transform: translateY(8px) scale(0.96); }
    to { opacity: 1; transform: translateY(0) scale(1); }
  }
  .game-modal-overlay {
    animation: modalFadeIn 0.15s ease;
  }
  .game-modal {
    animation: modalPopIn 0.18s ease;
  }
`;

const styles = {
  page: {
    minHeight: "100vh",
    background: BG,
    color: TEXT,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
    display: "flex",
    justifyContent: "center",
    alignItems: "flex-start",
    padding: "20px",
    position: "relative",
  },
  container: {
    width: "100%",
    maxWidth: 520,
  },
  header: {
    textAlign: "center",
    marginBottom: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: 700,
    margin: 0,
    letterSpacing: "-0.5px",
  },
  subtitle: {
    color: MUTED,
    fontSize: 14,
    marginTop: 8,
    marginBottom: 0,
  },
  controls: {
    display: "flex",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: 6,
    flex: "1 1 180px",
  },
  label: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: MUTED,
    fontWeight: 600,
  },
  select: {
    appearance: "none",
    background: SURFACE,
    color: TEXT,
    border: `1px solid ${BORDER}`,
    borderRadius: 10,
    padding: "12px 14px",
    fontSize: 15,
    cursor: "pointer",
    width: "100%",
  },
  input: {
    background: SURFACE,
    color: TEXT,
    border: `1px solid ${BORDER}`,
    borderRadius: 10,
    padding: "12px 14px",
    fontSize: 15,
    width: "100%",
  },
  inputError: {
    borderColor: WRONG,
  },
  errorText: {
    color: WRONG,
    fontSize: 12,
    margin: 0,
  },
  scoreboard: {
    display: "flex",
    gap: 12,
    marginBottom: 24,
  },
  scoreCard: {
    flex: 1,
    background: SURFACE,
    border: `1px solid ${BORDER}`,
    borderRadius: 12,
    padding: "14px 18px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  scoreLabel: {
    fontSize: 13,
    color: MUTED,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    fontWeight: 600,
  },
  scoreValue: {
    fontSize: 20,
    fontWeight: 700,
  },
  dateCard: {
    background: `linear-gradient(145deg, ${SURFACE} 0%, ${SURFACE_2} 100%)`,
    border: `1px solid ${BORDER}`,
    borderRadius: 16,
    padding: "20px",
    textAlign: "center",
    marginBottom: 24,
    boxShadow: "0 8px 24px rgba(0,0,0,0.35)",
  },
  prompt: {
    margin: 0,
    color: MUTED,
    fontSize: 14,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    fontWeight: 600,
  },
  date: {
    margin: "10px 0 0",
    fontSize: 30,
    fontWeight: 700,
    letterSpacing: "-0.5px",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, 1fr)",
    gap: 10,
  },
  button: {
    padding: "34px 10px",
    fontSize: 15,
    fontWeight: 500,
    borderRadius: 12,
    border: `1px solid ${BORDER}`,
    background: SURFACE,
    color: TEXT,
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  correctText: {
    color: CORRECT,
    fontWeight: 600,
    textAlign: "center",
    marginTop: 0,
    marginBottom: 18,
    fontSize: 17,
  },
  wrongText: {
    color: WRONG,
    fontWeight: 600,
    textAlign: "center",
    marginTop: 0,
    marginBottom: 18,
    fontSize: 17,
  },
  nextBtn: {
    display: "block",
    width: "100%",
    marginTop: 0,
    padding: "14px 24px",
    fontSize: 16,
    fontWeight: 600,
    borderRadius: 12,
    border: "none",
    background: ACCENT,
    color: "#fff",
    cursor: "pointer",
    transition: "filter 0.15s ease",
  },
  modalOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(0,0,0,0.65)",
    backdropFilter: "blur(4px)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    zIndex: 50,
  },
  modal: {
    width: "100%",
    maxWidth: 360,
    background: SURFACE,
    border: `1px solid ${BORDER}`,
    borderRadius: 16,
    padding: "24px 22px",
    boxShadow: "0 20px 60px rgba(0,0,0,0.5)",
  },
};