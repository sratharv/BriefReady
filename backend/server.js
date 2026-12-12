
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const { GoogleGenAI } = require("@google/genai");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

const MODEL = "gemini-3.5-flash-lite";

// Convert requirement names into a common format.
function normalizeName(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// Get the name from a requirement.
function getItemName(item) {
  if (typeof item === "string") return item;
  return item?.item || item?.requirement || "";
}

// Identify requirements that describe the same concept.
function getRequirementConcept(value) {
  const name = normalizeName(value);

  if (/\b(modern|design|aesthetic|style|visual)\b/.test(name)) {
    return "design-style";
  }

  if (
    /\b(quick|quickly|urgent|delivery|deliver|timeline|deadline|timeframe|schedule)\b/.test(name)
  ) {
    return "delivery-timeline";
  }

  return name;
}

// Remove duplicate requirements across status categories.
function removeDuplicateRequirements(result) {
  const confirmedNames = new Set(
    result.confirmed.map(item => normalizeName(item.item))
  );

  // Keep the delivery goal confirmed, but identify its missing deadline separately.
  result.unclear = result.unclear.map(item => {
    const name = normalizeName(getItemName(item));

    if (
      name === "quick delivery" &&
      confirmedNames.has("quick delivery")
    ) {
      if (typeof item === "string") {
        return "Delivery timeline";
      }

      return {
        ...item,
        item: "Delivery timeline"
      };
    }

    return item;
  });

  const used = new Set();

  result.confirmed = result.confirmed.filter(item => {
    const key = normalizeName(item.item);

    if (!key || used.has(key)) return false;

    used.add(key);
    return true;
  });

  result.unclear = result.unclear.filter(item => {
    const key = normalizeName(getItemName(item));

    if (!key || used.has(key)) return false;

    used.add(key);
    return true;
  });

  result.missing = result.missing.filter(item => {
    const key = normalizeName(getItemName(item));

    if (!key || used.has(key)) return false;

    used.add(key);
    return true;
  });

  // Keep only questions connected to unresolved requirements.
  const unresolved = new Set([
    ...result.unclear.map(item =>
      normalizeName(getItemName(item))
    ),
    ...result.missing.map(item =>
      normalizeName(getItemName(item))
    )
  ]);

  result.questions = result.questions
    .map(question => {
      if (
        normalizeName(question.requirement) === "quick delivery" &&
        unresolved.has("delivery timeline")
      ) {
        return {
          ...question,
          requirement: "Delivery timeline"
        };
      }

      return question;
    })
    .filter(question =>
      unresolved.has(normalizeName(question.requirement))
    );

  // Remove vague items already represented by unresolved requirements.
  const unresolvedConcepts = new Set([
    ...result.unclear.map(item =>
      getRequirementConcept(getItemName(item))
    ),
    ...result.missing.map(item =>
      getRequirementConcept(getItemName(item))
    )
  ]);

  result.vague = result.vague.filter(item => {
    const concept = getRequirementConcept(getItemName(item));

    return !concept || !unresolvedConcepts.has(concept);
  });

  return result;
}

function fallbackAnalysis(request) {
  const text = request.toLowerCase();

  const features = [
    ["Homepage", /\bhomepage\b|\bhome page\b/],
    ["Product listing", /\bproduct listing\b|\bcatalogue\b|\bcatalog\b/],
    ["Shopping cart", /\bshopping cart\b|\bcart\b/],
    ["Payment functionality", /\bpayment\b|\bcheckout\b/],
    ["Admin panel", /\badmin panel\b|\badmin dashboard\b/],
    ["Mobile-friendly design", /\bmobile-friendly\b|\bmobile friendly\b|\bresponsive\b/],
    ["User login", /\blogin\b|\bsign in\b|\bauthentication\b/]
  ];

  const confirmed = features
    .filter(([name, pattern]) => pattern.test(text))
    .map(([name, pattern], index) => ({
      id: `req-${index + 1}`,
      item: name,
      source: request.match(pattern)?.[0] || "",
      reason: "Explicitly mentioned in the client request."
    }));

  const vague = [];

  if (/\bmodern\b/i.test(request)) {
    vague.push({
      item: "Modern design",
      reason: "The client should provide design examples or style preferences.",
      source: request.match(/\bmodern\b/i)?.[0] || ""
    });
  }

  if (/as soon as possible|urgent|quickly/i.test(request)) {
    vague.push({
      item: "Urgent delivery",
      reason: "A specific completion date is required.",
      source: request.match(/as soon as possible|urgent|quickly/i)?.[0] || ""
    });
  }

  const missingDetails = [
    ["Project deadline", "What is the expected project deadline?"],
    ["Budget", "What is the available project budget?"],
    ["Target audience", "Who is the target audience?"],
    ["Acceptance criteria", "What conditions will define successful completion?"]
  ];

  const missing = missingDetails.map(([item]) => item);

  const questions = missingDetails.map(([item, question], index) => ({
    id: `q-${index + 1}`,
    requirement: item,
    question,
    category: "missing"
  }));

  const projectBrief = [
    "PROJECT BRIEF",
    "",
    "Original request:",
    request,
    "",
    "Confirmed requirements:",
    ...(confirmed.length
      ? confirmed.map(item => `- ${item.item}`)
      : ["- No requirements confirmed yet."]),
    "",
    "Details requiring confirmation:",
    ...missing.map(item => `- ${item}`),
    "",
    "Unconfirmed details have not been treated as final."
  ].join("\n");

  return {
    confirmed,
    unclear: [],
    missing,
    vague,
    project_brief: projectBrief,
    checklist: [
      "Confirm project scope",
      "Confirm deadline and budget",
      "Confirm target audience",
      "Confirm final acceptance criteria"
    ],
    questions
  };
}

function validateResult(result) {
  const arrayKeys = [
    "confirmed",
    "unclear",
    "missing",
    "vague",
    "checklist",
    "questions"
  ];

  if (!result || typeof result !== "object") {
    throw new Error("Invalid AI response.");
  }

  for (const key of arrayKeys) {
    if (!Array.isArray(result[key])) {
      throw new Error(`Invalid or missing ${key} array.`);
    }
  }

  if (typeof result.project_brief !== "string") {
    throw new Error("Invalid project brief.");
  }

  result.confirmed = result.confirmed.map((item, index) => {
    if (typeof item === "string") {
      return {
        id: `req-${index + 1}`,
        item,
        source: "",
        reason: ""
      };
    }

    return {
      id: item.id || `req-${index + 1}`,
      item: item.item || item.requirement || "Requirement",
      source: item.source || "",
      reason: item.reason || item.explanation || ""
    };
  });

  result.questions = result.questions.map((item, index) => {
    if (typeof item === "string") {
      return {
        id: `q-${index + 1}`,
        requirement: "",
        question: item,
        category: "missing"
      };
    }

    return {
      id: item.id || `q-${index + 1}`,
      requirement: item.requirement || "",
      question: item.question || "",
      category: item.category === "unclear" ? "unclear" : "missing"
    };
  });

  return removeDuplicateRequirements(result);
}

app.get("/", (req, res) => {
  res.send("BriefReady backend is running!");
});

app.post("/api/analyze", async (req, res) => {
  const { request } = req.body || {};

  if (typeof request !== "string" || !request.trim()) {
    return res.status(400).json({
      error: "Please enter a project request."
    });
  }

  if (request.length > 10000) {
    return res.status(400).json({
      error: "Request is too long. Please use fewer than 10,000 characters."
    });
  }

  const cleanRequest = request.trim();

  if (ai) {
    const prompt = `
You are BriefReady, a professional AI requirement analysis assistant.

Analyze this client request:
${JSON.stringify(cleanRequest)}

Return only valid JSON with these exact keys:
{
  "confirmed": [
    {
      "id": "req-1",
      "item": "Requirement",
      "source": "Exact words copied from the client request",
      "reason": "Why this is confirmed"
    }
  ],
  "unclear": [],
  "missing": [],
  "vague": [],
  "project_brief": "",
  "checklist": [],
  "questions": [
    {
      "id": "q-1",
      "requirement": "Exact unresolved requirement name",
      "question": "Question for the client",
      "category": "missing"
    }
  ]
}

IMPORTANT CLASSIFICATION RULES:

1. CONFIRMED:
Only requirements explicitly requested by the client.
Include the exact supporting source phrase.
Never invent or modify source phrases.

2. UNCLEAR:
Requirements mentioned by the client but missing important details.
Use a specific unresolved requirement name.
Do not repeat a requirement already listed as confirmed.

3. MISSING:
Important decisions not mentioned by the client.
Do not include features already explicitly requested.

4. VAGUE:
Subjective wording that needs clarification.
Explain what needs clarification and include its exact source phrase.
Vague wording is not automatically a separate confirmed requirement.

5. NO DUPLICATES:
A requirement must appear in only ONE of these three categories:
confirmed, unclear, or missing.
Do not put the same requirement in multiple categories.
Vague wording must not create a duplicate requirement.
Do not repeat the same concept using different names.
For example, "Modern design aesthetic" and "Modern design" represent the same concept.
If an item is already in unclear or missing, do not repeat it in vague.

6. DELIVERY TIMELINE:
If the client explicitly requests quick or urgent delivery, "Quick delivery" can be confirmed as a goal.
If the exact completion date is not provided, list "Delivery timeline" separately under unclear.
Ask the client for the specific completion date.
Do not use "Quick delivery" as the name of both requirements.

7. QUESTIONS:
Every question must match the exact item name of one requirement in unclear or missing.
Every unresolved requirement should have a useful question.
Do not ask questions about already confirmed requirements unless a separate unresolved detail is identified.

8. PROJECT BRIEF:
Use confirmed requirements only.
Clearly separate unresolved decisions from confirmed requirements.
Never present assumptions as facts.

9. Use simple professional English.
Return valid JSON only.
`;

    try {
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          temperature: 0.1
        }
      });

      const result = validateResult(JSON.parse(response.text));

      console.log("Analysis completed using Gemini.");

      return res.json({
        ...result,
        analysis_mode: "Gemini AI",
        notice: "Analysis generated by Gemini."
      });
    } catch (error) {
      console.error("Gemini unavailable or invalid response:", error.message);
      console.log("Using fallback analysis.");
    }
  }

  const result = validateResult(fallbackAnalysis(cleanRequest));

  return res.json({
    ...result,
    analysis_mode: "Fallback",
    notice: "Basic analysis is being used because AI is temporarily unavailable."
  });
});

app.use((error, req, res, next) => {
  console.error("Server error:", error.message);

  res.status(error.status || 500).json({
    error: error.status === 413
      ? "Request is too large."
      : "Something went wrong. Please try again."
  });
});

app.listen(PORT, () => {
  console.log(`BriefReady backend running on port ${PORT}`);
});
