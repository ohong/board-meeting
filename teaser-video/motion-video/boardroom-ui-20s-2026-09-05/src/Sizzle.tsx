import React from "react";
import { Audio } from "@remotion/media";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";

const ease = Easing.bezier(0.65, 0, 0.2, 1);
const options = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
  easing: ease,
} as const;
const tween = (f: number, a: number, b: number, x = 0, y = 1) =>
  interpolate(f, [a, b], [x, y], options);

type Capture = {
  file: string;
  from: number;
  label: string;
};

// Capture changes compress the observed session; screenshot text is never replaced.
const captures: Capture[] = [
  { file: "01-selection.png", from: 0, label: "01  Choose your board" },
  { file: "02-selected.png", from: 35, label: "01  Choose your board" },
  { file: "03-briefing.png", from: 82, label: "02  Bring a decision" },
  {
    file: "04-chair-question.png",
    from: 139,
    label: "03  You lead the conversation",
  },
  {
    file: "05-agent-invitation.png",
    from: 251,
    label: "04  Bring your own agent",
  },
  {
    file: "06-agent-connected.png",
    from: 281,
    label: "04  Bring your own agent",
  },
  { file: "07-agent-reply.png", from: 304, label: "04  Bring your own agent" },
  {
    file: "08-memo-top.png",
    from: 375,
    label: "05  Leave with an executive memo",
  },
  {
    file: "11-memo-actions-focused.png",
    from: 468,
    label: "05  Leave with an executive memo",
  },
  {
    file: "08-memo-top.png",
    from: 526,
    label: "05  Leave with an executive memo",
  },
];

function World({ frame }: { frame: number }) {
  return (
    <AbsoluteFill
      style={{
        background: "linear-gradient(125deg,#eef4f8,#e6eff6 46%,#f6f4ee)",
      }}
    >
      {[false, true].map((right) => (
        <div
          key={String(right)}
          style={{
            position: "absolute",
            width: 700,
            height: 1600,
            overflow: "hidden",
            left: right ? 1460 : -240,
            top: 170 + tween(frame, 0, 600, 0, right ? 32 : -32),
            opacity: 0.6,
            maskImage: `linear-gradient(to ${right ? "left" : "right"},black 45%,transparent),linear-gradient(to bottom,transparent,black 15%)`,
            maskComposite: "intersect",
          }}
        >
          <Img
            src={staticFile("images/01-choose-your-board.png")}
            style={{
              position: "absolute",
              width: 3581,
              maxWidth: "none",
              height: 2240,
              left: right ? -2881 : 0,
              top: right ? -474 : -294,
            }}
          />
        </div>
      ))}
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 22%,#ffffff90,transparent 66%)",
        }}
      />
    </AbsoluteFill>
  );
}

function Camera({
  frame,
  children,
}: {
  frame: number;
  children: React.ReactNode;
}) {
  // A shared camera preserves the room geometry while states change underneath it.
  const chairFocus = tween(frame, 199, 223) - tween(frame, 233, 251);
  const agentFocus = tween(frame, 315, 342) - tween(frame, 351, 375);
  const memoFocus = tween(frame, 393, 427) - tween(frame, 444, 468);
  const zoom = 1 + chairFocus * 0.1 + agentFocus * 0.12 + memoFocus * 0.09;
  return (
    <AbsoluteFill
      style={{
        transformOrigin: "50% 50%",
        transform: `translate(${-chairFocus * 75 - agentFocus * 70}px, ${-chairFocus * 39 - agentFocus * 37 - memoFocus * 22}px) scale(${zoom})`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
}

function Website({ frame }: { frame: number }) {
  const close = tween(frame, 516, 554);
  const entrance = tween(frame, 0, 28);
  return (
    <div
      style={{
        position: "absolute",
        left: 96,
        top: 76 + close * 315 + (1 - entrance) * 18,
        width: 1728,
        height: 972,
        borderRadius: 22,
        overflow: "hidden",
        background: "#fafafa",
        border: "1px solid #ffffff",
        transformOrigin: "50% 0%",
        transform: `scale(${1 - close * 0.32})`,
        boxShadow: "0 32px 85px #33485c24, 0 3px 12px #33485c13",
      }}
    >
      <Camera frame={frame}>
        {captures.map((capture) => (
          <AbsoluteFill
            key={capture.from}
            style={{
              opacity:
                capture.from === 0
                  ? 1
                  : tween(frame, capture.from, capture.from + 10),
            }}
          >
            <Img
              src={staticFile(`captures/${capture.file}`)}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                objectPosition: "center top",
              }}
            />
          </AbsoluteFill>
        ))}
      </Camera>
    </div>
  );
}

function StepCaption({ frame }: { frame: number }) {
  const labels = captures.filter(
    (c, i) => i === 0 || c.label !== captures[i - 1].label,
  );
  return (
    <>
      {labels.map((capture, index) => {
        const next = labels[index + 1]?.from ?? 516;
        return (
          <div
            key={capture.label}
            style={{
              position: "absolute",
              top: 22,
              left: 101,
              fontSize: 27,
              fontWeight: 500,
              color: "#313a42",
              letterSpacing: -0.5,
              opacity:
                (capture.from === 0
                  ? 1
                  : tween(frame, capture.from + 2, capture.from + 18)) *
                (1 - tween(frame, next - 8, next + 2)),
              transform: `translateY(${tween(frame, capture.from, capture.from + 20, 5, 0)}px)`,
            }}
          >
            {capture.label}
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          right: 101,
          top: 26,
          fontSize: 20,
          color: "#687783",
          opacity: 0.75 * (1 - tween(frame, 511, 529)),
        }}
      >
        boardmeet.ing
      </div>
    </>
  );
}

function Close({ frame }: { frame: number }) {
  const reveal = tween(frame, 526, 555);
  return (
    <div
      style={{
        position: "absolute",
        top: 119,
        width: "100%",
        textAlign: "center",
        opacity: reveal,
        transform: `translateY(${(1 - reveal) * 19}px)`,
        color: "#12171e",
      }}
    >
      <div
        style={{
          fontSize: 94,
          fontWeight: 700,
          letterSpacing: -5.8,
          lineHeight: 1.03,
        }}
      >
        Boardroom
      </div>
      <div
        style={{
          fontSize: 31,
          color: "#61707c",
          marginTop: 15,
          letterSpacing: -0.8,
        }}
      >
        Your AI board of directors
      </div>
      <div
        style={{
          fontSize: 38,
          fontWeight: 500,
          marginTop: 23,
          letterSpacing: -1.2,
        }}
      >
        boardmeet.ing
      </div>
    </div>
  );
}

export function Sizzle({ withAudio = true }: { withAudio?: boolean }) {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        fontFamily: "Arial, Helvetica, sans-serif",
        background: "#eaf0f4",
      }}
    >
      <World frame={frame} />
      <Website frame={frame} />
      <StepCaption frame={frame} />
      <Close frame={frame} />
      {withAudio && <Audio src={staticFile("audio/sizzle-mix.wav")} />}
    </AbsoluteFill>
  );
}
