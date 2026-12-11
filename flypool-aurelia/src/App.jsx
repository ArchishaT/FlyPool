import { cloneElement, isValidElement, useId, useMemo, useState } from "react";
import {
  ArrowDownUp, ArrowRight, CalendarDays, Check, ChevronDown, Clock3,
  Globe2, Headphones, Menu, Minus, Plane, Plus, ShieldCheck, Sparkles,
  Users, X
} from "lucide-react";
import A11yBar from "./A11yBar.jsx";
import Results from "./Results.jsx";
import PoolChat from "./PoolChat.jsx";
import { iataFrom, searchFlights } from "./api.js";

const destinations = [
  {
    city: "Florence", country: "Italy", code: "FLR", note: "Art, gardens & quiet mornings",
    image: "https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1000&q=85",
    price: "₹42,800"
  },
  {
    city: "Kyoto", country: "Japan", code: "KIX", note: "A slower kind of discovery",
    image: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1000&q=85",
    price: "₹58,400"
  },
  {
    city: "Amalfi Coast", country: "Italy", code: "NAP", note: "The art of doing nothing",
    image: "https://images.unsplash.com/photo-1533587851505-d119e13fa0d7?auto=format&fit=crop&w=1000&q=85",
    price: "₹47,600"
  }
];

function Field({ label, icon: Icon, children, className = "" }) {
  const id = useId();
  const isInput = isValidElement(children) && (children.type === "input" || children.type === "select");
  return <div className={`field ${className}`} role={isInput ? undefined : "group"} aria-labelledby={isInput ? undefined : id}>
    <label htmlFor={isInput ? id : undefined} id={isInput ? undefined : id}>{label}</label>
    <div className="field-control">{Icon && <Icon size={17} strokeWidth={1.7} aria-hidden="true" />}{isInput ? cloneElement(children, { id }) : children}</div>
  </div>;
}

export default function App() {
  const [trip, setTrip] = useState("Round trip");
  const [from, setFrom] = useState("Mumbai (BOM)");
  const [to, setTo] = useState("London (LHR)");
  const [depart, setDepart] = useState("2027-01-18");
  const [returnDate, setReturnDate] = useState("2027-01-28");
  const [travellers, setTravellers] = useState(1);
  const [cabin, setCabin] = useState("Economy");
  const [menuOpen, setMenuOpen] = useState(false);
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [pool, setPool] = useState(null);
  const [notice, setNotice] = useState("");

  const formattedDepart = useMemo(() => new Date(`${depart}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), [depart]);
  const formattedReturn = useMemo(() => new Date(`${returnDate}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }), [returnDate]);

  function swapPlaces() {
    setFrom(to);
    setTo(from);
  }

  async function handleSearch(event) {
    event.preventDefault();
    const a = iataFrom(from), b = iataFrom(to);
    if (!a || !b) { setNotice("Please choose an airport from the suggestions, for example “Mumbai (BOM)”."); return; }
    if (a === b) { setNotice("Please choose two different airports."); return; }
    setNotice(""); setSearching(true); setSearchError(""); setResults(null);
    try { setResults({ ...(await searchFlights(a, b)), from: a, to: b }); }
    catch (e) { setSearchError(e.message); }
    finally { setSearching(false); }
  }

  function chooseDestination(city) {
    setTo(city);
    window.scrollTo({ top: 0, behavior: "smooth" });
    setNotice(`${city} selected as your destination.`);
  }

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">Skip to main content</a>
      <div className="topline">
        <span>AN ELEVATED WAY TO SEE THE WORLD</span>
        <span className="topline-right"><A11yBar /><span><Globe2 size={13} aria-hidden="true" /> ENGLISH · INR</span></span>
      </div>

      <header className="site-header">
        <a className="brand" href="#" aria-label="Fly Pool home">
          <span className="brand-mark"><Plane size={19} /></span>
          <span>FLY <i>POOL</i></span>
        </a>
        <nav className={menuOpen ? "main-nav open" : "main-nav"} aria-label="Main navigation">
          <a className="active" href="#book">Book a flight</a>
          <a href="#destinations">Discover</a>
          <a href="#experience">The experience</a>
          <a href="#help">Help</a>
        </nav>
        <div className="header-actions">
          <button className="text-button" onClick={() => setNotice("Your account area will be available when sign-in is connected.")}>Sign in</button>
          <button className="outline-button" onClick={() => setNotice("Account registration will be connected to the booking backend.")}>Join FlyPool <ArrowRight size={14} /></button>
          <button className="mobile-menu" aria-label={menuOpen ? "Close menu" : "Open menu"} onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
        </div>
      </header>

      <main id="main" tabIndex={-1}>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-image" role="img" aria-label="Airplane wing above soft clouds at golden hour" />
          <div className="hero-shade" />
          <div className="hero-content">
            <div className="eyebrow light"><span /> THE WORLD, WELL ARRANGED</div>
            <h1 id="hero-title">Travel well.<br /><em>Remember always.</em></h1>
            <p>Considered journeys for those who believe<br className="desktop-break" /> the way there matters just as much.</p>
            <a className="hero-link" href="#book">Begin your journey <ArrowRight size={16} /></a>
          </div>
          <div className="hero-caption"><span>01 / 03</span><span>THE ART OF ARRIVAL</span></div>
        </section>
<br></br>
<br></br>
<br></br>
<br></br>
<br></br>
        <section className="booking-wrap" id="book" aria-labelledby="booking-title">
          <div className="booking-heading">
            <div>
              <div className="eyebrow"><span /> YOUR NEXT CHAPTER</div>
              <h2 id="booking-title">Where shall we take you?</h2>
            </div>
            <p>Good journeys begin with a little thought.</p>
          </div>

          <form className="booking-panel" onSubmit={handleSearch}>
            <div className="booking-topline">
              <div className="trip-tabs" role="group" aria-label="Trip type">
                {["Round trip", "One way"].map(type => <button key={type} type="button" className={trip === type ? "trip-tab selected" : "trip-tab"} onClick={() => setTrip(type)}>{type}</button>)}
              </div>
              <span className="booking-note"><ShieldCheck size={15} /> Thoughtful travel, from search to arrival</span>
            </div>

            <div className="route-fields">
              <Field label="From" icon={Plane}>
                <input value={from} onChange={e => setFrom(e.target.value)} placeholder="City or airport" list="airport-options" required />
              </Field>
              <button className="swap-button" type="button" onClick={swapPlaces} aria-label="Swap departure and destination"><ArrowDownUp size={17} /></button>
              <Field label="To" icon={Plane} className="destination-field">
                <input value={to} onChange={e => setTo(e.target.value)} placeholder="Where to?" list="airport-options" required />
              </Field>
              <datalist id="airport-options">
                <option value="Mumbai (BOM)" /><option value="Delhi (DEL)" /><option value="London (LHR)" /><option value="Paris (CDG)" /><option value="New York (JFK)" /><option value="Singapore (SIN)" /><option value="Dubai (DXB)" /><option value="Tokyo (HND)" /><option value="Bengaluru (BLR)" /><option value="Chennai (MAA)" /><option value="Hyderabad (HYD)" /><option value="Kolkata (CCU)" /><option value="Goa (GOI)" />
              </datalist>
            </div>

            <div className="details-fields">
              <Field label="Departure" icon={CalendarDays}>
                <input type="date" value={depart} min="2026-12-11" onChange={e => setDepart(e.target.value)} required />
              </Field>
              {trip === "Round trip" && <Field label="Return" icon={CalendarDays}>
                <input type="date" value={returnDate} min={depart} onChange={e => setReturnDate(e.target.value)} required />
              </Field>}
              <Field label="Travellers" icon={Users}>
                <div className="traveller-control">
                  <button type="button" aria-label="Remove one traveller" disabled={travellers <= 1} onClick={() => setTravellers(v => Math.max(1, v - 1))}><Minus size={14} /></button>
                  <span>{travellers} {travellers === 1 ? "traveller" : "travellers"}</span>
                  <button type="button" aria-label="Add one traveller" disabled={travellers >= 9} onClick={() => setTravellers(v => Math.min(9, v + 1))}><Plus size={14} /></button>
                </div>
              </Field>
              <Field label="Cabin class" icon={Sparkles}>
                <select value={cabin} onChange={e => setCabin(e.target.value)}>
                  <option>Economy</option><option>Premium Economy</option><option>Business</option><option>First</option>
                </select>
              </Field>
            </div>

            {notice && <p className="form-notice" role="status">{notice}</p>}
            <div className="booking-bottom">
              <span className="flexible-note"><Check size={14} /> Flexible plans, considered options</span>
              <button className="search-button" type="submit">Search flights <ArrowRight size={17} /></button>
            </div>
          </form>

          <Results data={results} loading={searching} error={searchError} onPool={setPool} />
        </section>

        <section className="destinations section-container" id="destinations">
          <div className="section-heading">
            <div><div className="eyebrow"><span /> A FEW PLACES TO BEGIN</div><h2>Somewhere wonderful awaits.</h2></div>
            <a href="#book" className="subtle-link">Explore all destinations <ArrowRight size={15} /></a>
          </div>
          <div className="destination-grid">
            {destinations.map((place, index) => <article className="destination" key={place.city}>
              <button className="destination-image" onClick={() => chooseDestination(`${place.city} (${place.code})`)} aria-label={`Choose ${place.city} as destination`} style={{ backgroundImage: `url("${place.image}")` }}>
                <span className="image-number">0{index + 1}</span><span className="image-arrow"><ArrowRight size={17} /></span>
              </button>
              <div className="destination-info">
                <div><h3>{place.city}</h3><span>{place.country}</span></div>
                <p>{place.note}</p>
                <button className="destination-price" onClick={() => chooseDestination(`${place.city} (${place.code})`)}>Sample fare from {place.price} <ArrowRight size={14} /></button>
              </div>
            </article>)}
          </div>
        </section>

        <section className="experience" id="experience">
          <div className="experience-image" role="img" aria-label="Elegant aircraft cabin with comfortable seating" />
          <div className="experience-copy">
            <div className="eyebrow light"><span /> THE FlyPool DIFFERENCE</div>
            <h2>The pleasure is<br /><em>in every detail.</em></h2>
            <p>From the first search to the final arrival, we believe travel should feel considered. Clear choices, thoughtful service and the freedom to make the journey your own.</p>
            <a href="#book" className="hero-link">Discover the experience <ArrowRight size={16} /></a>
          </div>
        </section>

        <section className="promise section-container" id="help">
          <div className="promise-item"><ShieldCheck size={22} /><div><h3>Clarity at every step</h3><p>Transparent choices and clear information before you book.</p></div></div>
          <div className="promise-item"><Headphones size={22} /><div><h3>Human when it matters</h3><p>Help that feels personal, not complicated.</p></div></div>
          <div className="promise-item"><Clock3 size={22} /><div><h3>Time, well spent</h3><p>A simpler way to plan the journey ahead.</p></div></div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#"><span className="brand-mark"><Plane size={17} /></span><span>FlyPool <i>AIR</i></span></a>
        <p>Travel, considered.</p>
        <span>© 2026 FlyPool · A CONCEPT EXPERIENCE</span>
      </footer>
      {pool && <PoolChat flight={pool} onClose={() => setPool(null)} />}
    </div>
  );
}
