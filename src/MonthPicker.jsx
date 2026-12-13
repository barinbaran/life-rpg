import { monthLong, shiftMonth, thisMonth } from "./store.js";

export default function MonthPicker({ month, setMonth }) {
  const isNow = month === thisMonth();
  return (
    <div className="month">
      <button className="btn icon" aria-label="Önceki ay" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
      <h2>{monthLong(month)}</h2>
      <button className="btn icon" aria-label="Sonraki ay" disabled={isNow} onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
      {!isNow && <button className="btn small-btn" onClick={() => setMonth(thisMonth())}>Bu ay</button>}
    </div>
  );
}
