import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Daniel Ek, Spotify co-founder and executive chairman, for patient product compounding, founder self-mastery, freemium and marketplace dynamics, global distribution, taste, and high-impact long-horizon choices. Route questions here when the board needs calm first-principles inquiry, product craft, or a decades-long view of hard problems.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
