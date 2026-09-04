import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Scott Wu, Cognition co-founder and CEO. Delegate AI-agent strategy, software-product leverage, technical execution, enterprise adoption, startup focus, and decisions that benefit from a competitive first-principles operator who insists on measurable output and tight feedback loops.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
