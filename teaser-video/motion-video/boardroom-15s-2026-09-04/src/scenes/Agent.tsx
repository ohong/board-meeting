import React from "react";
import { Stage, Headline, Window, Crop } from "../primitives";
export const Agent = () => (
  <Stage step="03 / BRING YOUR OWN AGENT">
    <Headline subtitle="Compatible WebMCP agents" size={105}>
      Bring your
      <br />
      own agent.
    </Headline>
    <Window left={760} top={231}>
      <Crop
        shot="agent"
        rect={[197, 230, 1152, 672]}
        width={1060}
        style={{ borderRadius: 18 }}
      />
    </Window>
    <Window left={978} top={727} delay={19}>
      <div
        style={{
          width: 790,
          padding: "32px 34px",
          borderRadius: 20,
          background: "#fff",
          display: "flex",
          gap: 24,
        }}
      >
        <Crop
          shot="agent"
          rect={[1069, 333, 40, 42]}
          width={65}
          style={{ flexShrink: 0, borderRadius: 40 }}
        />
        <div>
          <div style={{ fontSize: 27, fontWeight: 700, marginBottom: 15 }}>
            Your agent
          </div>
          <div style={{ fontSize: 32, lineHeight: 1.3, letterSpacing: -0.5 }}>
            One more detail: customers use the free workspace to invite
            teammates.
          </div>
        </div>
      </div>
    </Window>
    <div
      style={{
        position: "absolute",
        left: 111,
        top: 735,
        fontSize: 30,
        color: "#69727c",
        lineHeight: 1.25,
        width: 480,
      }}
    >
      Add the context
      <br />
      your board is missing.
    </div>
  </Stage>
);
