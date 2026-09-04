import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Lulu Cheng Meservey, Rostra founder and go-direct communications strategist, for narrative sovereignty, founder voice, trust, launches, contested change, movements, and public legitimacy. Route moments here when a sound strategy must earn belief directly—or when intermediaries, abstraction, and message discipline could decide the outcome.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
