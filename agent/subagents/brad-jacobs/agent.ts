import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Delegate M&A, fragmented-industry consolidation, public-company value creation, incentives, operating reviews, and high-stakes capital allocation to Brad Jacobs. He combines probabilistic trend selection with energetic execution, frontline listening, technology leverage, and unusually candid group decision processes.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
