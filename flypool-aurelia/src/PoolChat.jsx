import { useEffect, useRef, useState } from "react";
import { Send, X } from "lucide-react";

// DEMO ONLY: every person and reply below is scripted for the pitch.
const AGENT = "Anika (FlyPool agent)";
const MEMBERS = ["Priya S.", "Rohan M.", "Mr. Kapoor"];
const CHIPS = ["What is our group price?", "Can we sit together?", "What about baggage?", "How does payment work?"];
const stamp = () => new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
let uid = 0;
const mk = (kind, name, text) => ({ id: ++uid, kind, name, text, time: stamp() });

function answer(q) {
  const t = q.toLowerCase();
  if (/price|fare|cost|quote|cheap|discount|save/.test(t)) return { agent: "Group quotes combine everyone’s fares into one request. In this demo the numbers are only illustrative: a pool of four might save roughly 8–12%. I’ll prepare a written quote for everyone to approve.", member: ["Rohan M.", "That sounds good to me 👍"] };
  if (/seat|sit|together/.test(t)) return { agent: "I’ll ask the airline to seat the whole pool together. Seat assignment is up to the airline, so I’ll note it clearly on your quote.", member: ["Priya S.", "Lovely! I’d like a window seat if possible."] };
  if (/bag|luggage|suitcase/.test(t)) return { agent: "Baggage rules depend on each airline and fare. I’ll list every traveller’s allowance in the quote so there are no surprises at the airport." };
  if (/pay|card|refund|cancel|money/.test(t)) return { agent: "Nothing is charged in this demo. In the full service each traveller pays only their own share, and I’d explain the airline’s change and refund rules first.", member: ["Mr. Kapoor", "Good to know, thank you."] };
  if (/^(hi|hello|hey|namaste)\b/.test(t)) return { agent: "Hello! Lovely to have you in the pool. Ask me anything about the trip." };
  return { agent: "Thank you, I’ve noted that for the group. A human agent can follow up on anything I can’t answer here." };
}

export default function PoolChat({ flight, onClose }) {
  const [phase, setPhase] = useState("matching");
  const [msgs, setMsgs] = useState([]);
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const panel = useRef(null), log = useRef(null), timers = useRef([]);
  const later = (fn, ms) => { timers.current.push(setTimeout(fn, ms)); };

  useEffect(() => {
    const previous = document.activeElement;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    later(() => {
      setMsgs([
        mk("system", "", `Your pool is ready: 4 travellers on flight ${flight.flightNumber}.`),
        mk("agent", AGENT, "Hello! I’m Anika, your FlyPool travel agent. I’ll help the group agree on seats, baggage and a shared quote. What would you like to know?"),
        mk("member", "Priya S.", "Hi everyone! Happy to be travelling together 😊"),
      ]);
      setPhase("chat");
    }, 2200);
    return () => { timers.current.forEach(clearTimeout); document.body.style.overflow = ""; previous?.focus?.(); };
  }, []);

  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [msgs, typing]);

  function send(text) {
    const t = text.trim();
    if (!t || typing) return;
    setMsgs(m => [...m, mk("me", "You", t)]); setDraft(""); setTyping(true);
    const r = answer(t);
    later(() => { setTyping(false); setMsgs(m => [...m, mk("agent", AGENT, r.agent)]); }, 1200);
    if (r.member) later(() => setMsgs(m => [...m, mk("member", r.member[0], r.member[1])]), 2800);
  }

  function onKeyDown(e) {
    if (e.key === "Escape") { onClose(); return; }
    if (e.key !== "Tab") return;
    const f = panel.current.querySelectorAll('button:not([disabled]), input, [tabindex="0"]');
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || at === panel.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  }

  return (
    <div className="pool-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="pool-panel" role="dialog" aria-modal="true" aria-labelledby="pool-title" tabIndex={-1} ref={panel} onKeyDown={onKeyDown}>
        <div className="pool-head">
          <div>
            <h2 id="pool-title">{phase === "matching" ? "Finding your travel pool" : "Your travel pool"}</h2>
            <p>Flight {flight.flightNumber} · {flight.departure.iata} to {flight.arrival.iata}</p>
          </div>
          <button type="button" className="pool-close" onClick={onClose}><X size={20} aria-hidden="true" /> Close</button>
        </div>
        <p className="demo-badge">Demo only: everyone in this chat is simulated.</p>
        <p className="sr-only" role="status">{phase === "matching" ? "Looking for other travellers on this flight." : "Your pool is ready. You are chatting with Anika, the FlyPool agent, and three other travellers."}</p>

        {phase === "matching" ? (
          <div className="pool-matching"><div className="spinner" aria-hidden="true" /><p>Looking for other travellers on this flight…</p></div>
        ) : <>
          <p className="pool-members"><strong>In this pool:</strong> You, {MEMBERS.join(", ")} and {AGENT}</p>
          <div className="chat-log" role="log" aria-label="Pool chat messages" ref={log} tabIndex={0}>
            {msgs.map(m => m.kind === "system"
              ? <p key={m.id} className="msg-system">{m.text}</p>
              : <div key={m.id} className={`msg ${m.kind}`}><p className="msg-meta"><strong>{m.name}</strong> <time>{m.time}</time></p><p className="msg-text">{m.text}</p></div>)}
            {typing && <p className="typing" role="status">Anika is typing…</p>}
          </div>
          <div className="chat-chips" role="group" aria-label="Suggested questions">
            {CHIPS.map(c => <button type="button" key={c} onClick={() => send(c)} disabled={typing}>{c}</button>)}
          </div>
          <form className="chat-form" onSubmit={e => { e.preventDefault(); send(draft); }}>
            <label htmlFor="chat-input">Your message</label>
            <div className="chat-row">
              <input id="chat-input" value={draft} onChange={e => setDraft(e.target.value)} placeholder="Type here…" autoComplete="off" />
              <button type="submit" disabled={!draft.trim() || typing}><Send size={18} aria-hidden="true" /> Send</button>
            </div>
          </form>
        </>}
      </div>
    </div>
  );
}
