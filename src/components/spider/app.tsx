import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { collectedMicro, formatUsdc, inFlightMicro } from "@/lib/spider/engine";
import { useSpider } from "@/lib/spider/store";
import { Desk } from "@/components/spider/desk";
import { Floor } from "@/components/spider/floor";
import { Loom } from "@/components/spider/loom";
import { PaySheet } from "@/components/spider/pay-sheet";

const VIEWS = [
  { id: "floor", label: "Floor" },
  { id: "loom", label: "Loom" },
  { id: "desk", label: "Desk" },
] as const;

export function SpiderApp() {
  const view = useSpider((state) => state.view);
  const setView = useSpider((state) => state.setView);
  const ledger = useSpider((state) => state.ledger);
  const automate = useSpider((state) => state.automate);
  const autoOffer = useSpider((state) => state.autoOffer);
  const toggleAutomate = useSpider((state) => state.toggleAutomate);
  const toggleAutoOffer = useSpider((state) => state.toggleAutoOffer);
  const search = useSpider((state) => state.search);
  const banner = useSpider((state) => state.banner);
  const setBanner = useSpider((state) => state.setBanner);
  const [query, setQuery] = useState("");

  useEffect(() => {
    void useSpider.persist.rehydrate();
    const id = window.setInterval(() => useSpider.getState().pulse(), 2000);
    return () => window.clearInterval(id);
  }, []);

  const collected = collectedMicro(ledger);
  const inFlight = inFlightMicro(ledger);

  return (
    <div>
      <header className="header">
        <div className="wrap stack" style={{ padding: "16px 0" }}>
          <div className="row-actions" style={{ justifyContent: "space-between" }}>
            <div className="row-actions">
              <span className="mark" aria-hidden="true" />
              <div>
                <h1 className="wordmark">Trendy Spider</h1>
                <p className="kicker">x402 floor · base sepolia</p>
              </div>
            </div>
            <button type="button" className="stat" onClick={() => setView("desk")}>
              <span className="kicker">Collected</span>
              <b>{formatUsdc(collected)}</b>
              <span className="kicker">In flight {formatUsdc(inFlight)}</span>
            </button>
          </div>
          <p className="lede" style={{ margin: 0 }}>
            Settled is the only number treated as collected. The loom spends a quarter of that on the skill the floor
            was missing.
          </p>
          <ol className="steps">
            <li>Look</li>
            <li>Offer</li>
            <li>402</li>
            <li>Sign</li>
            <li>Pending</li>
            <li>Settle</li>
          </ol>
          <form
            className="row-actions"
            onSubmit={(event) => {
              event.preventDefault();
              search(query);
              setQuery("");
            }}
          >
            <label className="stack" style={{ flex: "1 1 220px" }}>
              <span className="kicker">Ask the floor</span>
              <input
                className="field"
                value={query}
                placeholder="What should an agent be able to do?"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <button type="submit" className="btn btn-silk" style={{ alignSelf: "end" }}>
              <Search size={16} aria-hidden="true" />
              Search
            </button>
          </form>
          <div className="row-actions">
            {VIEWS.map((item) => (
              <button
                key={item.id}
                type="button"
                className="nav-btn"
                aria-pressed={view === item.id}
                onClick={() => setView(item.id)}
              >
                {item.label}
              </button>
            ))}
            <button type="button" className="nav-btn" aria-pressed={automate} onClick={toggleAutomate}>
              {automate ? <span className="live-dot" aria-hidden="true" /> : null}
              {automate ? "Automate on" : "Automate off"}
            </button>
            <button type="button" className="nav-btn" aria-pressed={autoOffer} onClick={toggleAutoOffer}>
              {autoOffer ? "Auto offer on" : "Auto offer off"}
            </button>
          </div>
          {banner ? (
            <div className="banner" role="status">
              <p style={{ margin: 0 }}>{banner}</p>
              <button type="button" className="btn btn-text" onClick={() => setBanner(null)}>
                Dismiss
              </button>
            </div>
          ) : null}
        </div>
      </header>
      <main className="wrap" style={{ padding: "20px 0 48px" }}>
        {view === "floor" ? <Floor /> : null}
        {view === "loom" ? <Loom /> : null}
        {view === "desk" ? <Desk /> : null}
      </main>
      <PaySheet />
    </div>
  );
}
