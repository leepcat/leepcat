import { useEffect, useRef, useState } from "react";

const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function formatDisplayDate(d: Date): string {
  return `${d.getUTCDate()} ${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

function sameDayUTC(a: Date, b: Date): boolean {
  return (
    a.getUTCFullYear() === b.getUTCFullYear() &&
    a.getUTCMonth() === b.getUTCMonth() &&
    a.getUTCDate() === b.getUTCDate()
  );
}

function dayTimeUTC(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}

interface DateRangePickerProps {
  startDate: Date;
  endDate: Date;
  onChange: (start: Date, end: Date) => void;
}

export function DateRangePicker({
  startDate,
  endDate,
  onChange,
}: DateRangePickerProps) {
  const now = new Date();
  const todayUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const todayTime = dayTimeUTC(todayUtc);

  type ActiveField = "start" | "end" | null;
  const [activeField, setActiveField] = useState<ActiveField>(null);
  const open = activeField !== null;
  const [viewYear, setViewYear] = useState(endDate.getUTCFullYear());
  const [viewMonth, setViewMonth] = useState(endDate.getUTCMonth());

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setActiveField(null);
      }
    }
    function handleEsc(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.stopPropagation();
        setActiveField(null);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleEsc, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleEsc, true);
    };
  }, [open]);

  function toggleField(field: "start" | "end", focusDate: Date) {
    if (activeField === field) {
      setActiveField(null);
      return;
    }
    setViewYear(focusDate.getUTCFullYear());
    setViewMonth(focusDate.getUTCMonth());
    setActiveField(field);
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (
      viewYear > todayUtc.getUTCFullYear() ||
      (viewYear === todayUtc.getUTCFullYear() &&
        viewMonth >= todayUtc.getUTCMonth())
    ) {
      return;
    }
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function handleDayClick(day: Date) {
    if (dayTimeUTC(day) > todayTime || !activeField) return;

    if (activeField === "start") {
      const nextEnd = dayTimeUTC(day) > dayTimeUTC(endDate) ? day : endDate;
      onChange(day, nextEnd);
    } else {
      const nextStart = dayTimeUTC(day) < dayTimeUTC(startDate) ? day : startDate;
      onChange(nextStart, day);
    }
    setActiveField(null);
  }

  const firstDayOfMonth = new Date(Date.UTC(viewYear, viewMonth, 1));
  const startWeekday = firstDayOfMonth.getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();

  const cells: Array<Date | null> = [];
  for (let i = 0; i < startWeekday; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(new Date(Date.UTC(viewYear, viewMonth, d)));
  }

  const atCurrentMonth =
    viewYear > todayUtc.getUTCFullYear() ||
    (viewYear === todayUtc.getUTCFullYear() &&
      viewMonth >= todayUtc.getUTCMonth());

  return (
    <div className="drp-wrapper" ref={containerRef}>
      <div className="date-grid">
        <button
          type="button"
          className={`date-trigger${activeField === "start" ? " active" : ""}`}
          onClick={() => toggleField("start", startDate)}
          aria-label="Select start date"
        >
          <span className="date-trigger-label">From</span>
          <span className="date-trigger-val">{formatDisplayDate(startDate)}</span>
        </button>

        <button
          type="button"
          className={`date-trigger${activeField === "end" ? " active" : ""}`}
          onClick={() => toggleField("end", endDate)}
          aria-label="Select end date"
        >
          <span className="date-trigger-label">To</span>
          <span className="date-trigger-val">{formatDisplayDate(endDate)}</span>
        </button>
      </div>

      {open && (
        <div className="calendar-popover" role="region" aria-label="Calendar">
          <div className="calendar-header">
            <button
              type="button"
              className="calendar-nav-btn"
              onClick={prevMonth}
              aria-label="Previous month"
            >
              ‹
            </button>
            <span className="calendar-month-label">
              {MONTHS_LONG[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              className="calendar-nav-btn"
              onClick={nextMonth}
              disabled={atCurrentMonth}
              aria-label="Next month"
            >
              ›
            </button>
          </div>

          <div className="calendar-weekdays">
            {WEEKDAYS.map((w) => (
              <span key={w} className="calendar-weekday">
                {w}
              </span>
            ))}
          </div>

          <div className="calendar-grid">
            {cells.map((cell, idx) => {
              if (!cell) {
                return <span key={`empty-${idx}`} className="calendar-empty" />;
              }

              const t = dayTimeUTC(cell);
              const isFuture = t > todayTime;
              const isStart = sameDayUTC(cell, startDate);
              const isEnd = sameDayUTC(cell, endDate);
              const isInRange =
                t > dayTimeUTC(startDate) && t < dayTimeUTC(endDate);

              let cls = "calendar-day";
              if (isStart || isEnd) cls += " selected";
              else if (isInRange) cls += " in-range";
              if (isFuture) cls += " disabled";

              return (
                <button
                  key={t}
                  type="button"
                  className={cls}
                  disabled={isFuture}
                  onClick={() => handleDayClick(cell)}
                >
                  {cell.getUTCDate()}
                </button>
              );
            })}
          </div>

          <div className="calendar-footer">
            {activeField === "end" ? "Select end date" : "Select start date"}
          </div>
        </div>
      )}
    </div>
  );
}
