import React from "react";
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import { StoneWorld, clamp } from "../primitives";
export const Close = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <StoneWorld closing />
      <div
        style={{
          position: "absolute",
          top: 278,
          left: 104,
          right: 104,
          textAlign: "center",
          opacity: interpolate(f, [0, 12], [0, 1], clamp),
          translate: `0 ${interpolate(f, [0, 20], [28, 0], clamp)}px`,
        }}
      >
        <div
          style={{
            fontSize: 194,
            fontWeight: 700,
            letterSpacing: -12,
            lineHeight: 1,
          }}
        >
          Boardroom
        </div>
        <div
          style={{
            fontSize: 77,
            fontWeight: 400,
            letterSpacing: -3.5,
            marginTop: 31,
          }}
        >
          Your board. Your call.
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 724,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 72,
          fontWeight: 500,
          letterSpacing: -3,
          opacity: interpolate(f, [4, 12], [0, 1], clamp),
        }}
      >
        boardmeet.ing
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 65,
          left: 0,
          right: 0,
          textAlign: "center",
          fontSize: 19,
          color: "#737b84",
          letterSpacing: 1.2,
        }}
      >
        AI-SIMULATED ADVISERS
      </div>
    </AbsoluteFill>
  );
};
