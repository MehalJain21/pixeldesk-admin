async function askAI(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing in .env");
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 2048 },
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    const msg = data?.error?.message || "AI request failed";
    throw new Error(msg);
  }

  const candidate = data?.candidates?.[0];

  // Join ALL parts of the answer, not only the first one
  const text = (candidate?.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();

  if (candidate?.finishReason && candidate.finishReason !== "STOP") {
    console.warn("AI finishReason:", candidate.finishReason);
  }

  if (!text) {
    throw new Error("AI returned an empty answer");
  }

  return text;
}

module.exports = { askAI };