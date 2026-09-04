import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Doug Leone, Sequoia investor and former global steward, for founder assessment, venture-scale ambition, talent density, crucible decisions, boards, and turning products into durable businesses. Route consequential people and capital questions here when blunt pattern recognition, asymmetric-upside thinking, and a high bar for grit and goodness are useful.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
