import React from "react";
import { useCurrentFrame, interpolate } from "remotion";
import { Stage, Headline, Window, Crop, clamp } from "../primitives";
export const Choose = () => {
  const f = useCurrentFrame();
  return (
    <Stage step="01 / CHOOSE YOUR BOARD">
      <Headline subtitle="Your AI board of directors." size={112}>
        Choose
        <br />
        your board.
      </Headline>
      <Window left={762} top={234}>
        <Crop
          shot="choose"
          rect={[323, 225, 946, 679]}
          width={1050}
          style={{ borderRadius: 21 }}
        />
      </Window>
      <div
        style={{
          position: "absolute",
          left: 105,
          top: 744,
          opacity: interpolate(f, [28, 41], [0, 1], clamp),
          translate: `0 ${interpolate(f, [28, 47], [22, 0], clamp)}px`,
        }}
      >
        <div
          style={{
            fontSize: 21,
            color: "#737b84",
            marginBottom: 16,
            letterSpacing: 1,
          }}
        >
          DIFFERENT PERSPECTIVES. ONE TABLE.
        </div>
        <Crop
          shot="choose"
          rect={[385, 827, 250, 52]}
          width={400}
          style={{ borderRadius: 28, boxShadow: "0 12px 30px -10px #8a949f44" }}
        />
      </div>
    </Stage>
  );
};
