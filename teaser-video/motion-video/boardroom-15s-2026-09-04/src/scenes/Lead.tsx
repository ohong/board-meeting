import React from "react";
import { Stage, Headline, Window, Crop } from "../primitives";
export const Lead = () => (
  <Stage step="02 / LEAD THE CONVERSATION">
    <Headline subtitle="Ask follow-ups. Call on advisers." size={96}>
      You lead the
      <br />
      conversation.
    </Headline>
    <Window left={761} top={229}>
      <Crop
        shot="lead"
        rect={[128, 225, 1074, 662]}
        width={1060}
        style={{ borderRadius: 20 }}
      />
    </Window>
    <Window left={790} top={690} delay={19}>
      <Crop
        shot="lead"
        rect={[783, 693, 648, 185]}
        width={1030}
        style={{ borderRadius: 30 }}
      />
    </Window>
  </Stage>
);
