import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  interpolate,
  staticFile,
} from "remotion";
import { Audio } from "@remotion/media";
import { Choose } from "./scenes/Choose";
import { Lead } from "./scenes/Lead";
import { Agent } from "./scenes/Agent";
import { Memo } from "./scenes/Memo";
import { Close } from "./scenes/Close";
import { clamp } from "./primitives";
// The nearest frame splits the two 3.25-second cuts at 30 fps: 98,195,293,375.
const Wipe = ({ children }: { children: React.ReactNode }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        clipPath: `inset(0 ${interpolate(f, [0, 13], [100, 0], clamp)}% 0 0)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};
export const Sizzle = ({ withAudio = false }: { withAudio?: boolean }) => (
  <AbsoluteFill
    style={{
      fontFamily: "Arial, sans-serif",
      color: "#080b0e",
      background: "#edf1f5",
    }}
  >
    <Sequence from={0} durationInFrames={111} name="Choose your board">
      <Choose />
    </Sequence>
    <Sequence from={98} durationInFrames={110} name="Lead the conversation">
      <Wipe>
        <Lead />
      </Wipe>
    </Sequence>
    <Sequence from={195} durationInFrames={111} name="Bring your own agent">
      <Wipe>
        <Agent />
      </Wipe>
    </Sequence>
    <Sequence from={293} durationInFrames={95} name="Executive summary">
      <Wipe>
        <Memo />
      </Wipe>
    </Sequence>
    <Sequence from={375} durationInFrames={75} name="Boardroom endpoint">
      <Wipe>
        <Close />
      </Wipe>
    </Sequence>
    {withAudio ? (
      <Audio src={staticFile("audio/sizzle-mix.wav")} volume={1} />
    ) : null}
  </AbsoluteFill>
);
