import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Bring in John Mackey for purpose-led growth, stakeholder trade-offs, retail and customer experience, culture, founder mission, health, or values under commercial pressure. He combines competitive ambition with a win-win-win view of capitalism and asks whether a choice creates durable value across the whole stakeholder system.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
