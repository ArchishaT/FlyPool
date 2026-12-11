import { useEffect, useRef } from "react";
import { Users } from "lucide-react";

const STATUS = { scheduled: "Scheduled", active: "In the air", landed: "Landed", cancelled: "Cancelled", incident: "Incident reported", diverted: "Diverted", unknown: "Status unknown" };
const time = (iso, tz) => { if (!iso) return "—"; try { return new Intl.DateTimeFormat("en-GB", { timeZone: tz || "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso)); } catch { return iso.slice(11, 16); } };
const day = iso => iso ? new Date(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "";

export default function Results({ data, loading, error, onPool }) {
  const heading = useRef(null);
  useEffect(() => { if (!loading && (data || error)) heading.current?.focus(); }, [data, error, loading]);

  if (loading) return <section className="results"><p className="results-card" role="status">Checking live flights… this can take a few seconds.</p></section>;
  if (!data && !error) return null;

  const ins = data?.travelInsights, c = ins?.climate, shown = data?.flights?.slice(0, 10) || [];
  return (
    <section className="results" id="flight-results" aria-labelledby="results-title">
      <h2 id="results-title" tabIndex={-1} ref={heading}>
        {error ? "We couldn’t check flights" : `${data.count} live flight${data.count === 1 ? "" : "s"} from ${data.from} to ${data.to}`}
      </h2>
      {error && <p className="results-card error" role="alert">{error}</p>}
      {data && <>
        <p className="results-card">{data.notice}</p>
        {ins && (ins.timeDifference || c?.temperature) && <div className="results-card insights">
          <h3>Good to know</h3>
          <ul>
            {ins.timeDifference && <li>Time difference: {ins.timeDifference.label} ({ins.timeDifference.destinationAhead ? "destination is ahead" : "destination is behind"}).</li>}
            {c?.temperature && <li>Today in {c.place}: {Math.round(c.temperature.min)}° to {Math.round(c.temperature.max)}°C, {c.conditions.toLowerCase()}.</li>}
          </ul>
        </div>}
        {data.count === 0 && <p className="results-card">No live flights were found for this route right now. Please try another route, such as Mumbai (BOM) to Delhi (DEL).</p>}
        <ul className="flight-list">
          {shown.map(f => (
            <li key={f.id} className="flight-card">
              <div>
                <h3>{f.airline} <span className="fc-no">{f.flightNumber}</span></h3>
                <p className={`fc-status s-${f.status}`}>{STATUS[f.status] || f.status}</p>
              </div>
              <div className="fc-times">
                <p><span className="fc-label">Departs</span><strong>{time(f.departure.actual || f.departure.estimated || f.departure.scheduled, f.departure.timezone)}</strong>{f.departure.iata} · {day(f.departure.scheduled)}</p>
                <p><span className="fc-label">Arrives</span><strong>{time(f.arrival.actual || f.arrival.estimated || f.arrival.scheduled, f.arrival.timezone)}</strong>{f.arrival.iata} · {day(f.arrival.scheduled)}</p>
                {f.departure.delay > 0 && <p className="fc-delay">Running {f.departure.delay} minutes late</p>}
              </div>
              <button type="button" className="pool-btn" onClick={() => onPool(f)}>
                <Users size={18} aria-hidden="true" /> Join a travel pool<span className="sr-only"> for flight {f.flightNumber}</span>
              </button>
            </li>
          ))}
        </ul>
        {data.count > shown.length && <p className="results-more">Showing the first {shown.length} of {data.count}.</p>}
      </>}
    </section>
  );
}
