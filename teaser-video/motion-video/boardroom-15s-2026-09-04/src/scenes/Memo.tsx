import React from "react";
import { Stage, Headline, Window, Crop } from "../primitives";
export const Memo = () => (
  <Stage step="04 / LEAVE WITH A PLAN">
    <Headline subtitle="Your executive summary." size={96}>
      Leave with a<br />
      clear next step.
    </Headline>
    <Window left={880} top={223}>
      <Crop
        shot="memo"
        rect={[310, 228, 916, 699]}
        width={900}
        style={{ borderRadius: 19 }}
      />
    </Window>
    <Window left={626} top={690} delay={12}>
      <div
        style={{
          width: 1160,
          padding: "28px 32px",
          borderRadius: 20,
          background: "#fff",
          display: "flex",
          gap: 22,
          boxShadow: "0 20px 45px #8491a633",
        }}
      >
        <Crop
          shot="memo"
          rect={[378, 561, 35, 37]}
          width={48}
          style={{ flexShrink: 0, borderRadius: 30 }}
        />
        <div>
          <div style={{ fontSize: 37, fontWeight: 700, letterSpacing: -0.9 }}>
            Test a 14-day trial with new signups.
          </div>
          <div style={{ fontSize: 27, color: "#69727c", marginTop: 13 }}>
            Keep a limited free entry point while measuring the results.
          </div>
        </div>
      </div>
    </Window>
  </Stage>
);
