import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Brian Armstrong, technical founder and CEO of Coinbase, with a long-horizon mission to expand economic freedom through open financial infrastructure. Route crypto, regulated fintech, product simplification, mission alignment, decentralized systems, operating cadence, or asymmetric innovation bets to him.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
