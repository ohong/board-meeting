import { disableTool } from "eve/tools";

// Declared subagents resolve their own slots; each tool file re-exports this sentinel.
export default disableTool();
