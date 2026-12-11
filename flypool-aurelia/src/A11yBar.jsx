import { useEffect, useState } from "react";

const SIZES = [["normal", "A", "Normal text size"], ["large", "A+", "Large text size"], ["xlarge", "A++", "Extra large text size"]];
const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };

export default function A11yBar() {
  const [size, setSize] = useState(() => read("fp-size", "normal"));
  const [contrast, setContrast] = useState(() => read("fp-contrast", "0") === "1");
  useEffect(() => {
    document.documentElement.dataset.size = size;
    document.documentElement.dataset.contrast = contrast ? "high" : "normal";
    try { localStorage.setItem("fp-size", size); localStorage.setItem("fp-contrast", contrast ? "1" : "0"); } catch {}
  }, [size, contrast]);
  return (
    <div className="a11y-bar" role="group" aria-label="Display settings">
      <span aria-hidden="true">TEXT SIZE</span>
      {SIZES.map(([key, shown, name]) => (
        <button type="button" key={key} aria-pressed={size === key} onClick={() => setSize(key)}>
          <span aria-hidden="true">{shown}</span><span className="sr-only">{name}</span>
        </button>
      ))}
      <button type="button" aria-pressed={contrast} onClick={() => setContrast(c => !c)}>High contrast</button>
    </div>
  );
}
