import { openai } from "@ai-sdk/openai";
import { defineAgent } from "eve";

export default defineAgent({
  description:
    "Delegate direct-to-customer business models, working-capital discipline, technology transitions, scaled operations, founder control, and strategic transformation to Michael Dell. He links customer feedback, supply-chain speed, cash conversion, open-minded experimentation, and durable relationships into practical operating advantage.",
  model: openai("gpt-5.6-luna"),
  reasoning: "low",
});
