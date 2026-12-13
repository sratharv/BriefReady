
import { useEffect, useState } from "react";
import {
  Sparkles, FileText, CheckCircle2, AlertCircle,
  CircleHelp, Copy, RotateCcw, ClipboardList,
  MessageSquare, Zap, ShieldCheck, Download,
  History, Save, Trash2, ArrowLeft, Check
} from "lucide-react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

const example = `Build a modern e-commerce website with user login, shopping cart and payment functionality. It should be responsive and delivered quickly.`;

const HISTORY_KEY = "briefready_history";

function readHistory() {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function App() {
  const [request, setRequest] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [copied, setCopied] = useState(false);
  const [answers, setAnswers] = useState({});
  const [history, setHistory] = useState(readHistory);
  const [showHistory, setShowHistory] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch {
      setNotice("Browser storage is full. Some history may not be saved.");
    }
  }, [history]);

  function list(value) {
    return Array.isArray(value) ? value : [];
  }

  function getItemName(item) {
    if (typeof item === "string") return item;
    return item?.item || item?.requirement || item?.phrase || "Requirement";
  }

  function removeResolvedChecklistItems(checklist, requirement) {
    const stopWords = new Set([
      "the", "and", "for", "with", "from", "project", "confirm",
      "define", "select", "decide", "choose", "provide", "final",
      "details", "method", "information", "requirement", "specific",
      "preferences", "preference", "structure", "management"
    ]);
    const rawWords = String(requirement || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(word => word.length > 2 && !stopWords.has(word));

    // Match common wording differences between questions and checklist tasks.
    const aliases = {
      timeline: ["date", "deadline", "launch"],
      delivery: ["date", "deadline", "launch"],
      deadline: ["date", "timeline", "launch"],
      gateway: ["payment", "payments"],
      catalog: ["product", "products"],
      aesthetic: ["design", "style", "visual"],
      modern: ["design", "style"]
    };
    const keywords = new Set(rawWords);
    rawWords.forEach(word => (aliases[word] || []).forEach(alias => keywords.add(alias)));

    if (!keywords.size) return list(checklist);

    return list(checklist).flatMap(entry => {
      const text = getItemName(entry);
      const parts = String(text).split(/\s+and\s+/i);
      const remaining = parts.filter(part => {
        const words = part.toLowerCase().split(/[^a-z0-9]+/);
        const isActionItem = /confirm|define|select|decide|choose|specify|provide|identify|determine|establish|set|configure|select|finalize/i.test(part);
        const matchesRequirement = [...keywords].some(word => words.includes(word));
        return !(isActionItem && matchesRequirement);
      });
      if (!remaining.length) return [];
      if (remaining.length === parts.length) return [entry];
      return remaining.map(part => typeof entry === "string" ? part.trim() : { ...entry, item: part.trim() });
    });
  }

  function buildCurrentStatus(data) {
    const confirmed = list(data.confirmed).map(item => `- ${getItemName(item)}`);
    const unresolved = [
      ...list(data.unclear).map(item => `- ${getItemName(item)} (unclear)`),
      ...list(data.missing).map(item => `- ${getItemName(item)} (missing decision)`),
      ...list(data.vague).map(item => `- ${getItemName(item)} (needs clearer wording)`)
    ];
    return [
      "CURRENT STATUS (updated after client answers)",
      "",
      "Confirmed:",
      ...(confirmed.length ? confirmed : ["- None yet."]),
      "",
      "Still requiring attention:",
      ...(unresolved.length ? unresolved : ["- No unresolved items currently identified."]),
      "",
      `Pending client questions: ${list(data.questions).length}`
    ].join("\n");
  }

  function saveToHistory(data, originalRequest) {
    const entry = {
      id: Date.now(),
      request: originalRequest,
      result: data,
      savedAt: new Date().toLocaleString()
    };

    setHistory(previous => [
      entry,
      ...previous.filter(item => item.request !== originalRequest)
    ].slice(0, 30));
  }

  async function analyseRequest() {
    if (!request.trim()) {
      setNotice("Please enter a project request first.");
      return;
    }

    if (loading) return;

    setLoading(true);
    setNotice("");
    setResult(null);
    setAnswers({});
    setActiveTab("all");

    try {
      const response = await fetch(`${API_URL}/api/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: request.trim() })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Analysis failed.");
      }

      setResult(data);
      saveToHistory(data, request.trim());
    } catch (error) {
      setNotice(error.message || "Unable to analyse request. Check the backend connection.");
    } finally {
      setLoading(false);
    }
  }

  function updateAnswer(id, value) {
    setAnswers(previous => ({
      ...previous,
      [id]: value
    }));
  }

  function submitAnswer(question) {
    const answer = (answers[question.id] || "").trim();

    if (!answer) {
      setNotice("Please enter an answer before updating.");
      return;
    }

    setResult(previous => {
      if (!previous) return previous;

      const updated = { ...previous };

      const confirmed = list(previous.confirmed);
      const unclear = list(previous.unclear);
      const missing = list(previous.missing);

      const newRequirement = {
        id: `answered-${question.id}`,
        item: question.requirement || question.question,
        source: `Client answer: ${answer}`,
        reason: "Confirmed through the client's answer."
      };

      updated.confirmed = [
        ...confirmed.filter(item =>
          getItemName(item).toLowerCase() !==
          (question.requirement || "").toLowerCase()
        ),
        newRequirement
      ];

      const answeredRequirement = String(
        question.requirement || question.question || ""
      ).trim().toLowerCase();
      const isAnsweredItem = item =>
        getItemName(item).trim().toLowerCase() !== answeredRequirement;

      // Once the client answers, remove that item from every unresolved category.
      updated.unclear = unclear.filter(isAnsweredItem);
      updated.missing = missing.filter(isAnsweredItem);
      updated.vague = list(previous.vague).filter(isAnsweredItem);

      updated.questions = list(previous.questions).filter(
        item => item.id !== question.id
      );

      updated.checklist = removeResolvedChecklistItems(
        previous.checklist,
        question.requirement || question.question
      );

      const previousBrief = String(previous.project_brief || "")
        .split("\n\nCURRENT STATUS (updated after client answers)")[0]
        .trim();
      updated.project_brief = [
        previousBrief,
        `Confirmed through client answer:\\n- ${question.requirement || question.question}: ${answer}`,
        buildCurrentStatus(updated)
      ].filter(Boolean).join("\n\n");

      saveToHistory(updated, request);

      return updated;
    });

    setAnswers(previous => ({
      ...previous,
      [question.id]: ""
    }));

    setNotice("Answer saved and brief updated.");
  }

  function updateBrief(value) {
    setResult(previous => {
      if (!previous) return previous;

      const updated = { ...previous, project_brief: value };
      saveToHistory(updated, request);
      return updated;
    });
  }

  function openHistory(entry) {
    setRequest(entry.request);
    setResult(entry.result);
    setAnswers({});
    setShowHistory(false);
    setNotice("Saved brief reopened.");
  }

  function deleteHistory(id) {
    setHistory(previous => previous.filter(item => item.id !== id));
  }

  function downloadBrief() {
    if (!result) return;

    const content = [
      "BRIEFREADY - PROJECT BRIEF",
      "",
      "Original Client Request:",
      request,
      "",
      result.project_brief || "",
      "",
      "CONFIRMED REQUIREMENTS",
      ...list(result.confirmed).map(item =>
        `- ${getItemName(item)} | Source: ${item.source || "Not provided"}`
      ),
      "",
      "UNCLEAR REQUIREMENTS",
      ...list(result.unclear).map(item => `- ${getItemName(item)}`),
      "",
      "MISSING DECISIONS",
      ...list(result.missing).map(item => `- ${getItemName(item)}`),
      "",
      "CLIENT QUESTIONS",
      ...list(result.questions).map(item =>
        `- ${item.question || item}`
      )
    ].join("\n");

    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "BriefReady-Project-Brief.txt";
    link.click();

    URL.revokeObjectURL(url);
    setNotice("Project brief downloaded.");
  }

  async function copyText() {
    if (!result) return;

    try {
      await navigator.clipboard.writeText(
        JSON.stringify(result, null, 2)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice("Copy failed. Please try again.");
    }
  }

  const sections = [
    { id: "confirmed", title: "Confirmed requirements", icon: CheckCircle2 },
    { id: "unclear", title: "Unclear requirements", icon: CircleHelp },
    { id: "missing", title: "Missing decisions", icon: AlertCircle },
    { id: "vague", title: "Vague wording", icon: MessageSquare }
  ];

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
          <button className="secondary-btn" onClick={() => setShowHistory(!showHistory)}>
            <History size={15}/> History ({history.length})
          </button>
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

        {showHistory ? (
          <section className="results">
            <div className="results-heading">
              <div>
                <h2><History size={20}/> Saved brief history</h2>
                <p>Reopen your recent project analyses.</p>
              </div>
              <button className="secondary-btn" onClick={() => setShowHistory(false)}>
                <ArrowLeft size={15}/> Back
              </button>
            </div>

            {history.length === 0 ? (
              <p className="empty">No saved briefs yet. Analyse a project request to get started.</p>
            ) : (
              history.map(entry => (
                <div className="analysis-item" key={entry.id}>
                  <strong>{entry.request.slice(0, 120)}</strong>
                  <p>{entry.savedAt}</p>
                  <button className="secondary-btn" onClick={() => openHistory(entry)}>
                    <FileText size={15}/> Open brief
                  </button>
                  <button className="secondary-btn" onClick={() => deleteHistory(entry.id)}>
                    <Trash2 size={15}/> Delete
                  </button>
                </div>
              ))
            )}
          </section>
        ) : (
          <>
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

            {notice && <p role="status" className="empty">{notice}</p>}

            {result && (
              <section className="results">
                <div className="results-heading">
                  <div>
                    <span className="step-label">STEP 02</span>
                    <h2>Your requirement analysis</h2>
                    <p>Review, answer questions and refine your project brief.</p>
                  </div>
                  <button className="secondary-btn" onClick={() => {
                    setResult(null);
                    setNotice("");
                  }}>
                    <RotateCcw size={15}/> New analysis
                  </button>
                </div>

                <div className="stats">
                  {sections.map(section => {
                    const Icon = section.icon;
                    return (
                      <div className="stat-card" key={section.id}>
                        <Icon size={20}/>
                        <strong>{list(result[section.id]).length}</strong>
                        <span>{section.title}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="original-card">
                  <h3>Original client request</h3>
                  <p>{request}</p>
                </div>

                <div className="tabs">
                  {["all", "confirmed", "unclear", "missing", "vague"].map(tab => (
                    <button
                      className={activeTab === tab ? "tab active" : "tab"}
                      onClick={() => setActiveTab(tab)}
                      key={tab}
                    >
                      {tab === "all" ? "All results" : tab}
                    </button>
                  ))}
                </div>

                <div className="analysis-grid">
                  {sections
                    .filter(section => activeTab === "all" || activeTab === section.id)
                    .map(section => {
                      const Icon = section.icon;

                      return (
                        <div className={`analysis-card ${section.id}`} key={section.id}>
                          <h3><Icon size={18}/> {section.title}</h3>

                          {list(result[section.id]).length ? (
                            list(result[section.id]).map((item, index) => (
                              <div className="analysis-item" key={item.id || index}>
                                <strong>{getItemName(item)}</strong>
                                {typeof item === "object" && (
                                  <>
                                    <p>{item.reason || item.explanation || ""}</p>
                                    {section.id === "confirmed" && item.source && (
                                      <p className="source-highlight">
                                        <strong>Source from client:</strong> “{item.source}”
                                      </p>
                                    )}
                                  </>
                                )}
                              </div>
                            ))
                          ) : (
                            <p className="empty">No items identified.</p>
                          )}
                        </div>
                      );
                    })}
                </div>

                <div className="output-card">
                  <h3><MessageSquare size={18}/> Answer and update</h3>
                  <p>Answer each question to confirm the related requirement.</p>

                  {list(result.questions).length ? (
                    list(result.questions).map(question => (
                      <div className="analysis-item" key={question.id}>
                        <strong>{question.question || question}</strong>
                        <p>Related requirement: {question.requirement || "To be confirmed"}</p>

                        <textarea
                          value={answers[question.id] || ""}
                          onChange={event => updateAnswer(question.id, event.target.value)}
                          placeholder="Type the client's answer here..."
                        />

                        <button
                          className="secondary-btn"
                          onClick={() => submitAnswer(question)}
                        >
                          <Check size={15}/> Submit answer and update brief
                        </button>
                      </div>
                    ))
                  ) : (
                    <p className="empty">All available questions have been answered.</p>
                  )}
                </div>

                <div className="original-card">
                  <h3><FileText size={18}/> Editable project brief</h3>
                  <textarea
                    className="brief-editor"
                    value={result.project_brief || ""}
                    onChange={event => updateBrief(event.target.value)}
                  />
                </div>

                <div className="output-grid">
                  <div className="output-card">
                    <h3><ClipboardList size={18}/> Deliverables checklist</h3>
                    {list(result.checklist).length ? (
                      list(result.checklist).map((item, index) => (
                        <label className="check-item" key={index}>
                          <input type="checkbox"/>
                          {typeof item === "string" ? item : item.item}
                        </label>
                      ))
                    ) : (
                      <p className="empty">No checklist items.</p>
                    )}
                  </div>

                  <div className="output-card">
                    <h3><MessageSquare size={18}/> Questions for the client</h3>
                    {list(result.questions).length ? (
                      list(result.questions).map((question, index) => (
                        <p className="question-item" key={question.id || index}>
                          {index + 1}. {question.question || question}
                        </p>
                      ))
                    ) : (
                      <p className="empty">No pending questions.</p>
                    )}
                  </div>
                </div>

                <div className="output-grid">
                  <button className="analyze-btn" onClick={downloadBrief}>
                    <Download size={17}/> Download project brief
                  </button>

                  <button className="analyze-btn copy-btn" onClick={copyText}>
                    <Copy size={17}/> {copied ? "Copied!" : "Copy complete analysis"}
                  </button>
                </div>
              </section>
            )}
          </>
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
