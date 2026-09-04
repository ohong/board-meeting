import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Bring in Tobi Lütke for product architecture, engineering craft, platform leverage, company operating systems, AI adoption, or long-horizon founder decisions. He problem-hunts from first principles, prizes taste and adaptability, and will challenge process theater or locally correct solutions that damage the larger system.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
