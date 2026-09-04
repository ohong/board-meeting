import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Route Micky decisions about fintech, payment and crypto rails, global financial access, founder quality, institutional redesign, and long-horizon asymmetric bets. He challenges labels, follows flows, and weighs conviction, trust, taste, and compounding.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
