import { useState } from "react";
import { api } from "../api";

const EXAMPLES = [
  "Under $600, rating at least 4.5, evening",
  "From New York to London under $600",
  "AeroNova with rating above 4.6",
];

export default function RecommendationsPanel({ onBook }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  async function ask() {
    if (!text.trim()) {
      setError("Describe what you're looking for first.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setResult(await api.getRecommendations(text));
    } catch (err) {
      setError(err.message || "Could not get recommendations");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="agent-panel">
      <div className="agent-head">
        <div className="agent-icon" aria-hidden="true">✦</div>
        <div>
          <h2>Smart flight finder</h2>
          <p className="muted">Tell the assistant your budget, rating, route, airline, or time preference.</p>
        </div>
      </div>

      <div className="agent-input-row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ask()}
          placeholder="e.g. Under $600, rating at least 4.5, evening"
          aria-label="Flight preference prompt"
        />
        <button className="btn primary small" onClick={ask} disabled={loading}>
          {loading ? "Thinking…" : "Recommend"}
        </button>
      </div>

      <div className="agent-examples">
        <span className="label">Try:</span>
        {EXAMPLES.map((example) => (
          <button key={example} onClick={() => setText(example)}>{example}</button>
        ))}
      </div>

      {error && <div className="agent-error">{error}</div>}

      {result && (
        <div className="agent-result">
          <div className="agent-summary">
            <strong>{result.results.length} smart pick{result.results.length === 1 ? "" : "s"}</strong>
            {result.usedFallback && <span>No exact match — showing the best overall flights.</span>}
          </div>
          <div className="agent-cards">
            {result.results.map((flight, index) => (
              <article className="agent-card" key={flight.id}>
                <div className="agent-card-top">
                  <span className="agent-rank">#{index + 1}</span>
                  <span className="agent-score">{flight.score} match</span>
                </div>
                <h3>{flight.fromCode} → {flight.toCode}</h3>
                <p className="muted">{flight.airline} · {flight.date}</p>
                <div className="agent-card-meta">
                  <strong>${flight.price}</strong>
                  <span>★ {flight.rating} ({flight.ratingCount})</span>
                  <span>{flight.seatsAvailable} seats</span>
                </div>
                <div className="agent-reasons">
                  {flight.reasons.map((reason) => <span key={reason}>{reason}</span>)}
                </div>
                <button className="btn primary small" onClick={() => onBook(flight)}>Book this flight</button>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
