
import { useState } from "react";
import {
  Sparkles, FileText, CheckCircle2, AlertCircle,
  CircleHelp, Copy, RotateCcw, ClipboardList,
  MessageSquare, Zap, ShieldCheck
} from "lucide-react";
import "./App.css";

const example = `Build a modern e-commerce website with user login, shopping cart and payment functionality. It should be responsive and delivered quickly.`;

function App() {
  const [request, setRequest] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [copied, setCopied] = useState(false);

  async function analyseRequest() {
    if (!request.trim()) {
      alert("Please enter a project request first.");
      return;
    }

    setLoading(true);
    setResult(null);

    try {
      const response = await fetch("http://localhost:5000/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request })
      });

      if (!response.ok) throw new Error("Analysis failed");

      const data = await response.json();
      setResult(data);
    } catch {
      alert("Unable to analyse request. Please check that the backend is running.");
    } finally {
      setLoading(false);
    }
  }

  function copyText() {
    if (!result) return;
    const text = JSON.stringify(result, null, 2);
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function updateBrief(value) {
    setResult({ ...result, project_brief: value });
  }

  const sections = [
    { id: "confirmed", title: "Confirmed requirements", icon: CheckCircle2 },
    { id: "unclear", title: "Unclear requirements", icon: CircleHelp },
    { id: "missing", title: "Missing decisions", icon: AlertCircle },
    { id: "vague", title: "Vague wording", icon: MessageSquare }
  ];

  function list(value) {
    if (Array.isArray(value)) return value;
    return [];
  }

  return (
    <div className="app">
      <header className="navbar">
        <a className="brand" href="#">
          <div className="brand-icon"><FileText size={21}/></div>
          <span>Brief<span className="brand-accent">Ready</span></span>
        </a>
        <div className="nav-right">
          <span className="ai-label"><Sparkles size={14}/> AI Powered</span>
          <span className="team-label">DUO 404</span>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-tag"><Zap size={14}/> SMART REQUIREMENT ANALYSIS</div>
          <h1>Turn vague requests into<br/>
            <span>crystal-clear project briefs.</span>
          </h1>
          <p>Understand what your client wants, discover what's missing, and start every project with clarity.</p>
        </section>

        <section className="input-card">
          <div className="section-heading">
            <div>
              <h2><FileText size={19}/> Client project request</h2>
              <p>Paste the original message received from your client.</p>
            </div>
            <span className="step-label">STEP 01</span>
          </div>

          <textarea
            value={request}
            onChange={e => setRequest(e.target.value)}
            placeholder="Example: Build a modern website with login, payment functionality and deliver it quickly..."
          />

          <div className="input-footer">
            <button className="example-btn" onClick={() => setRequest(example)}>
              Use example request
            </button>
            <span>{request.length} characters</span>
          </div>

          <button className="analyze-btn" onClick={analyseRequest} disabled={loading}>
            <Sparkles size={18}/>
            {loading ? "Analysing request..." : "Analyse Request"}
          </button>
        </section>

        {result && (
          <section className="results">
            <div className="results-heading">
              <div>
                <span className="step-label">STEP 02</span>
                <h2>Your requirement analysis</h2>
                <p>Review the extracted information and refine your project brief.</p>
              </div>
              <button className="secondary-btn" onClick={() => setResult(null)}>
                <RotateCcw size={15}/> New analysis
              </button>
            </div>

            <div className="stats">
              {sections.map(s => {
                const Icon = s.icon;
                return (
                  <div className="stat-card" key={s.id}>
                    <Icon size={20}/>
                    <strong>{list(result[s.id]).length}</strong>
                    <span>{s.title}</span>
                  </div>
                );
              })}
            </div>

            <div className="original-card">
              <h3>Original client request</h3>
              <p>{request}</p>
            </div>

            <div className="tabs">
              {["all", "confirmed", "unclear", "missing", "vague"].map(t => (
                <button className={activeTab === t ? "tab active" : "tab"}
                  onClick={() => setActiveTab(t)} key={t}>
                  {t === "all" ? "All results" : t}
                </button>
              ))}
            </div>

            <div className="analysis-grid">
              {sections.filter(s => activeTab === "all" || activeTab === s.id).map(s => {
                const Icon = s.icon;
                return (
                  <div className={`analysis-card ${s.id}`} key={s.id}>
                    <h3><Icon size={18}/> {s.title}</h3>
                    {list(result[s.id]).length ? list(result[s.id]).map((item, i) => (
                      <div className="analysis-item" key={i}>
                        <strong>{typeof item === "string" ? item : item.item || item.requirement || item.phrase}</strong>
                        {typeof item === "object" && <p>{item.reason || item.explanation || item.source || ""}</p>}
                      </div>
                    )) : <p className="empty">No items identified.</p>}
                  </div>
                );
              })}
            </div>

            <div className="original-card">
              <h3><FileText size={18}/> Editable project brief</h3>
              <textarea
                className="brief-editor"
                value={result.project_brief || ""}
                onChange={e => updateBrief(e.target.value)}
              />
            </div>

            <div className="output-grid">
              <div className="output-card">
                <h3><ClipboardList size={18}/> Deliverables checklist</h3>
                {list(result.checklist).map((item, i) => (
                  <label className="check-item" key={i}>
                    <input type="checkbox"/> {typeof item === "string" ? item : item.item}
                  </label>
                ))}
              </div>
              <div className="output-card">
                <h3><MessageSquare size={18}/> Questions for the client</h3>
                {list(result.questions).map((q, i) => (
                  <p className="question-item" key={i}>{i + 1}. {typeof q === "string" ? q : q.question}</p>
                ))}
              </div>
            </div>

            <button className="analyze-btn copy-btn" onClick={copyText}>
              <Copy size={17}/> {copied ? "Copied!" : "Copy complete analysis"}
            </button>
          </section>
        )}

        <section className="features">
          <div><ShieldCheck/><h3>No invented requirements</h3><p>Unknown details stay unconfirmed.</p></div>
          <div><Sparkles/><h3>AI-powered clarity</h3><p>Understand vague requests faster.</p></div>
          <div><FileText/><h3>Ready-to-use briefs</h3><p>Editable and actionable outputs.</p></div>
        </section>
      </main>

      <footer>
        <strong>BriefReady</strong> by DUO 404
        <span>Make uncertainty visible. Ask before assuming.</span>
      </footer>
    </div>
  );
}

export default App;
