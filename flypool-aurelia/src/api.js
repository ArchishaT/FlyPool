export async function searchFlights(from, to) {
  const r = await fetch("/api/search", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from, to }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong. Please try again in a moment.");
  return j;
}
// "Mumbai (BOM)" -> "BOM", or a bare "BOM" -> "BOM"
export function iataFrom(text) {
  const s = String(text || "").trim();
  const m = s.match(/\(([A-Za-z]{3})\)/) || s.match(/^([A-Za-z]{3})$/);
  return m ? m[1].toUpperCase() : null;
}
