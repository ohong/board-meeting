import React from "react";
import {
  AbsoluteFill,
  Easing,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { Audio } from "@remotion/media";

const ease = Easing.bezier(0.65, 0, 0.2, 1);
const soft = Easing.bezier(0.16, 1, 0.3, 1);
const opt = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
  easing: ease,
} as const;
const move = (f: number, a: number, b: number, x = 0, y = 1) =>
  interpolate(f, [a, b], [x, y], opt);
const fade = (f: number, a: number, b: number) => move(f, a, b);
const ink = "#14171d",
  muted = "#78818c",
  green = "#27846c";
const panel: React.CSSProperties = {
  background: "#ffffff",
  border: "1px solid #e3e6e9",
  borderRadius: 20,
};
const source = "images/01-choose-your-board.png";

function Crop({
  rect,
  width,
  style = {},
}: {
  rect: [number, number, number, number];
  width: number;
  style?: React.CSSProperties;
}) {
  const [x, y, w, h] = rect,
    s = width / w;
  return (
    <div
      style={{
        position: "relative",
        width,
        height: h * s,
        overflow: "hidden",
        ...style,
      }}
    >
      <Img
        src={staticFile(source)}
        style={{
          position: "absolute",
          maxWidth: "none",
          width: 1586 * s,
          height: 992 * s,
          left: -x * s,
          top: -y * s,
        }}
      />
    </div>
  );
}
function World() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(125deg,#eef4f8 0%,#e6eff6 46%,#f6f4ee 100%)",
      }}
    >
      <Crop
        rect={[0, 130, 310, 780]}
        width={660}
        style={{
          position: "absolute",
          left: -210,
          top: 200 - move(f, 0, 600, 0, 35),
          opacity: 0.64,
          maskImage:
            "linear-gradient(to right,black 45%,transparent),linear-gradient(to bottom,transparent,black 15%)",
          maskComposite: "intersect",
        }}
      />
      <Crop
        rect={[1276, 210, 310, 700]}
        width={700}
        style={{
          position: "absolute",
          right: -240,
          top: 310 + move(f, 0, 600, 0, 35),
          opacity: 0.6,
          maskImage:
            "linear-gradient(to left,black 45%,transparent),linear-gradient(to bottom,transparent,black 15%)",
          maskComposite: "intersect",
        }}
      />
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(ellipse at 50% 22%,#ffffff90,transparent 66%)",
        }}
      />
    </AbsoluteFill>
  );
}
function Plug({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <path
        d="M14 6v8m12-8v8M11 14h18v6a9 9 0 0 1-9 9v6m0-6a9 9 0 0 1-9-9"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
function Chair() {
  return (
    <svg width="31" height="31" viewBox="0 0 40 40" fill="none">
      <path
        d="M13 21V9h14v12M10 21h20v8H10zm2 8v6m16-6v6"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const people = [
  {
    name: "Sam Altman",
    tag: "Non-consensus bets",
    rect: [817, 483, 66, 66] as [number, number, number, number],
    seat: [125, 279],
  },
  {
    name: "Lulu Cheng Meservey",
    tag: "Communication",
    rect: [817, 597, 66, 66] as [number, number, number, number],
    seat: [333, 191],
  },
  {
    name: "David Heinemeier Hansson",
    tag: "Pricing",
    rect: [399, 709, 66, 66] as [number, number, number, number],
    seat: [539, 279],
  },
];
function Portrait({ i, size = 76 }: { i: number; size?: number }) {
  return (
    <Crop
      rect={people[i].rect}
      width={size}
      style={{
        borderRadius: "50%",
        border: "2px solid #fff",
        boxShadow: "0 5px 12px #18273712",
      }}
    />
  );
}

function Heading() {
  const f = useCurrentFrame();
  const titles = [
    {
      a: 0,
      b: 112,
      title: "Choose your board.",
      sub: "Different perspectives. One table.",
    },
    {
      a: 116,
      b: 235,
      title: "You lead the conversation.",
      sub: "Put your next big decision on the table.",
    },
    {
      a: 239,
      b: 365,
      title: "Bring your own agent.",
      sub: "Add the context your board is missing.",
    },
    {
      a: 369,
      b: 503,
      title: "Leave with a clear next step.",
      sub: "The discussion becomes your executive summary.",
    },
  ];
  return (
    <>
      {titles.map((t, i) => (
        <div
          key={t.title}
          style={{
            position: "absolute",
            left: 210,
            top: 151,
            opacity: fade(f, t.a + 6, t.a + 22) * (1 - fade(f, t.b, t.b + 10)),
            translate: `0 ${move(f, t.a + 6, t.a + 30, 16, 0) - move(f, t.b, t.b + 16, 0, 8)}px`,
          }}
        >
          <div
            style={{
              fontSize: 75,
              letterSpacing: -3.8,
              fontWeight: 650,
              lineHeight: 1.02,
            }}
          >
            {t.title}
          </div>
          <div
            style={{
              fontSize: 28,
              color: "#6f7883",
              marginTop: 19,
              letterSpacing: -0.3,
            }}
          >
            {t.sub}
          </div>
        </div>
      ))}
    </>
  );
}
function Header() {
  const f = useCurrentFrame();
  const meeting = move(f, 108, 140),
    memo = move(f, 363, 395);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: "100%",
        height: 59,
        borderBottom: "1px solid #e5e7ea",
        display: "flex",
        alignItems: "center",
        padding: "0 25px",
        gap: 9,
        background: "#fafbfd",
        borderRadius: "25px 25px 0 0",
      }}
    >
      {["#fa6b60", "#fac451", "#68cb80"].map((c) => (
        <div
          key={c}
          style={{ width: 13, height: 13, borderRadius: "50%", background: c }}
        />
      ))}
      <div
        style={{
          position: "absolute",
          left: 550,
          display: "flex",
          gap: 28,
          fontSize: 17,
          color: "#8b9199",
          alignItems: "center",
        }}
      >
        <span style={{ color: meeting < 0.5 ? ink : muted }}>
          {" "}
          {meeting > 0.5 ? "✓" : "1"} &nbsp; Board setup
        </span>
        <span style={{ color: meeting > 0.5 && memo < 0.5 ? ink : muted }}>
          {" "}
          {memo > 0.5 ? "✓" : "2"} &nbsp; Live boardroom
        </span>
        <span style={{ color: memo > 0.5 ? ink : muted }}>
          3 &nbsp; Executive memo
        </span>
      </div>
    </div>
  );
}
function Setup() {
  const f = useCurrentFrame(),
    out = 1 - move(f, 108, 134);
  return (
    <div style={{ opacity: out }}>
      <div
        style={{
          position: "absolute",
          left: 48,
          top: 91,
          fontSize: 20,
          fontWeight: 600,
          color: "#747d87",
          letterSpacing: 1.2,
        }}
      >
        SELECT YOUR AI ADVISERS
      </div>
      {people.map((p, i) => {
        const selected = move(f, 22 + i * 12, 36 + i * 12);
        return (
          <div
            key={p.name}
            style={{
              ...panel,
              position: "absolute",
              left: 48 + i * 474,
              top: 153,
              width: 456,
              height: 330,
              borderColor: selected > 0.5 ? "#bac4ce" : "#e3e6e9",
              boxShadow: `0 9px 18px #24364b0${Math.round(selected * 7)}`,
              opacity: fade(f, 2 + i * 4, 22 + i * 4),
              translate: `0 ${move(f, 2 + i * 4, 30 + i * 4, 18, 0)}px`,
            }}
          >
            <div
              style={{
                position: "absolute",
                left: 24,
                right: 24,
                top: 175,
                textAlign: "center",
                fontSize: i === 2 ? 25 : 28,
                fontWeight: 600,
                letterSpacing: -0.6,
              }}
            >
              {p.name}
            </div>
            <div
              style={{
                position: "absolute",
                left: 0,
                right: 0,
                top: 224,
                textAlign: "center",
                fontSize: 19,
                color: muted,
              }}
            >
              {p.tag}
            </div>
            <div
              style={{
                position: "absolute",
                right: 20,
                top: 20,
                width: 28,
                height: 28,
                borderRadius: "50%",
                border: "1px solid #d9dfe5",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: selected > 0.5 ? ink : "white",
                color: "white",
                fontSize: 19,
                scale: move(f, 22 + i * 12, 40 + i * 12, 0.8, 1),
              }}
            >
              {selected > 0.5 ? "✓" : ""}
            </div>
          </div>
        );
      })}
      <div
        style={{
          position: "absolute",
          left: 48,
          top: 535,
          fontSize: 22,
          color: muted,
          opacity: fade(f, 68, 88),
        }}
      >
        <strong style={{ color: ink }}>3 advisers selected</strong>{" "}
        &nbsp;·&nbsp; AI-simulated perspectives
      </div>
      <div
        style={{
          position: "absolute",
          right: 48,
          top: 517,
          padding: "17px 32px",
          borderRadius: 40,
          fontSize: 22,
          background: ink,
          color: "white",
          opacity: fade(f, 66, 86),
          scale: 1 - move(f, 98, 105, 0, 0.045) + move(f, 105, 114, 0, 0.045),
        }}
      >
        Start meeting &nbsp; →
      </div>
    </div>
  );
}
function SharedPortraits() {
  const f = useCurrentFrame(),
    meeting = move(f, 108, 143),
    memo = move(f, 363, 395);
  return (
    <>
      {people.map((p, i) => {
        const initialX = 238 + i * 474,
          initialY = 206;
        const targetX = p.seat[0],
          targetY = p.seat[1];
        const x = initialX + (targetX - initialX) * meeting;
        const y = initialY + (targetY - initialY) * meeting;
        return (
          <div
            key={p.name}
            style={{
              position: "absolute",
              left: x + (1090 + i * 84 - x) * memo,
              top: y + (92 - y) * memo,
              opacity: fade(f, 2 + i * 4, 22 + i * 4),
              zIndex: 8,
            }}
          >
            <div
              style={{ scale: 1 - memo * 0.24, transformOrigin: "top left" }}
            >
              <Portrait i={i} />
            </div>
            <div
              style={{
                position: "absolute",
                left: -65,
                top: 84,
                width: 205,
                textAlign: "center",
                fontSize: i === 2 ? 17 : 18,
                fontWeight: 500,
                opacity: meeting * (1 - memo),
              }}
            >
              {i === 2 ? "David Heinemeier Hansson" : p.name}
            </div>
            <div
              style={{
                position: "absolute",
                left: 59,
                top: 57,
                width: 15,
                height: 15,
                borderRadius: "50%",
                background: green,
                border: "3px solid white",
                opacity: meeting * (1 - memo),
              }}
            />
          </div>
        );
      })}
    </>
  );
}
function Meeting() {
  const f = useCurrentFrame(),
    enter = fade(f, 122, 147),
    agent = move(f, 237, 267),
    exit = 1 - fade(f, 367, 391);
  return (
    <div style={{ opacity: enter * exit }}>
      <div
        style={{
          position: "absolute",
          left: 34,
          top: 80,
          width: 1430,
          height: 73,
          borderRadius: 15,
          background: "#f5f7f9",
          display: "flex",
          alignItems: "center",
          padding: "0 22px",
          gap: 21,
        }}
      >
        <span
          style={{
            fontSize: 16,
            border: "1px solid #a6d1c4",
            color: green,
            background: "#eef9f5",
            borderRadius: 20,
            padding: "6px 12px",
          }}
        >
          ● LIVE
        </span>
        <span style={{ fontSize: 27, fontWeight: 550, letterSpacing: -0.5 }}>
          Launch publicly or start with a small beta?
        </span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 73,
          top: 266,
          width: 615,
          height: 239,
          borderRadius: "50%",
          background: "linear-gradient(160deg,#fff,#eef1f3)",
          border: "1px solid #d6dce2",
          boxShadow: "0 20px 25px #34465312, inset 0 0 0 14px #ffffff80",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 300,
          top: 354,
          fontSize: 17,
          letterSpacing: 1.2,
          color: "#9da6af",
        }}
      >
        YOUR AI BOARD
      </div>
      <div
        style={{
          position: "absolute",
          left: 343,
          top: 457,
          width: 64,
          height: 64,
          borderRadius: "50%",
          background: "#f8fafb",
          border: "2px solid #fff",
          boxShadow: "0 5px 15px #25364b1a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Chair />
        <div
          style={{
            position: "absolute",
            top: 71,
            left: -78,
            width: 220,
            textAlign: "center",
            fontSize: 18,
            fontWeight: 550,
          }}
        >
          You · Board chair
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 765,
          top: 182,
          width: 670,
          height: 387,
          ...panel,
          boxShadow: "0 14px 26px #26374b08",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 29,
            top: 26,
            fontSize: 17,
            color: muted,
            letterSpacing: 1,
          }}
        >
          MEETING MINUTES
        </div>
        <div
          style={{
            position: "absolute",
            left: 29,
            top: 74,
            right: 29,
            opacity: 1 - agent,
            translate: `0 ${agent * -14}px`,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              fontSize: 19,
              fontWeight: 650,
            }}
          >
            <Portrait i={2} size={38} /> David Heinemeier Hansson{" "}
            <span
              style={{
                marginLeft: "auto",
                fontSize: 14,
                color: green,
                fontWeight: 500,
              }}
            >
              ● SPEAKING
            </span>
          </div>
          <div
            style={{
              fontSize: 32,
              lineHeight: 1.26,
              letterSpacing: -0.6,
              marginTop: 18,
              opacity: fade(f, 172, 190),
              translate: `0 ${move(f, 172, 198, 13, 0)}px`,
            }}
          >
            Can a new team get started
            <br />
            without your help?
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 24,
            top: agent * 70 + 238 * (1 - agent),
            right: 24,
            height: agent * 144 + 64 * (1 - agent),
            borderRadius: 14,
            background: agent > 0.5 ? "#f0f7f5" : "#f5f7f9",
            border: `1px solid ${agent > 0.5 ? "#c6ddd4" : "#e2e7ec"}`,
            opacity: fade(f, 147, 165),
            translate: `0 ${move(f, 147, 177, 20, 0)}px`,
            padding: "18px 22px",
          }}
        >
          <div
            style={{ opacity: 1 - agent, fontSize: 25, whiteSpace: "nowrap" }}
          >
            <span style={{ color: "#477ea0" }}>@DHH</span> What would you test
            first? <span style={{ color: muted, marginLeft: 14 }}>↵</span>
          </div>
          <div
            style={{
              position: "absolute",
              left: 22,
              top: 18,
              right: 22,
              opacity: agent,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                fontSize: 19,
                fontWeight: 600,
                color: green,
              }}
            >
              <Plug size={25} /> Your agent{" "}
              <span
                style={{ fontWeight: 400, fontSize: 15, marginLeft: "auto" }}
              >
                Context added
              </span>
            </div>
            <div
              style={{
                fontSize: 30,
                lineHeight: 1.3,
                letterSpacing: -0.5,
                marginTop: 16,
              }}
            >
              Pilot teams still need
              <br />
              help with setup.
            </div>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 30,
            top: 235,
            right: 30,
            opacity: fade(f, 286, 306),
            translate: `0 ${move(f, 286, 313, 12, 0)}px`,
          }}
        >
          <div
            style={{
              display: "flex",
              gap: 11,
              alignItems: "center",
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            <Portrait i={2} size={32} /> David Heinemeier Hansson
          </div>
          <div
            style={{
              fontSize: 25,
              lineHeight: 1.28,
              marginTop: 13,
              color: "#525e69",
            }}
          >
            Then test the onboarding.
            <br />
            Keep the first launch small.
          </div>
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 94,
          top: 585,
          width: 570,
          opacity: fade(f, 263, 284),
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          color: green,
          fontSize: 18,
        }}
      >
        <Plug size={24} />
        <span>Your agent has joined the table</span>
      </div>
      <div
        style={{
          position: "absolute",
          left: 650,
          top: 395,
          width: 57,
          height: 57,
          borderRadius: "50%",
          color: green,
          background: "#eff8f4",
          border: "2px solid white",
          boxShadow: "0 7px 17px #25364b1a",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: fade(f, 249, 271),
          scale: move(f, 249, 279, 0.74, 1),
        }}
      >
        <Plug size={29} />
      </div>
    </div>
  );
}
function Memo() {
  const f = useCurrentFrame(),
    show = fade(f, 380, 402);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: show,
        translate: `0 ${move(f, 369, 404, 24, 0)}px`,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 91,
          fontSize: 18,
          letterSpacing: 1.2,
          color: muted,
        }}
      >
        EXECUTIVE MEMO
      </div>
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 134,
          fontSize: 27,
          fontWeight: 550,
          letterSpacing: -0.45,
        }}
      >
        Launch publicly or start with a small beta?
      </div>
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 207,
          right: 50,
          height: 160,
          borderRadius: 19,
          background: "#f0f6f3",
          border: "1px solid #c9ddd2",
          padding: "23px 29px",
        }}
      >
        <div
          style={{
            fontSize: 16,
            letterSpacing: 1.4,
            fontWeight: 650,
            color: green,
          }}
        >
          RECOMMENDATION
        </div>
        <div
          style={{
            fontSize: 43,
            lineHeight: 1.1,
            fontWeight: 600,
            letterSpacing: -1.4,
            marginTop: 17,
          }}
        >
          Start with a small beta. Fix onboarding first.
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 399,
          fontSize: 17,
          letterSpacing: 1.3,
          color: muted,
        }}
      >
        NEXT STEPS
      </div>
      {["Invite 20 teams", "Track setup completion", "Review in 2 weeks"].map(
        (text, i) => (
          <div
            key={text}
            style={{
              ...panel,
              position: "absolute",
              left: 50 + i * 476,
              top: 435,
              width: 448,
              height: 113,
              padding: "25px 23px",
              display: "flex",
              alignItems: "center",
              gap: 16,
              opacity: fade(f, 408 + i * 5, 428 + i * 5),
              translate: `0 ${move(f, 408 + i * 5, 435 + i * 5, 14, 0)}px`,
            }}
          >
            <span
              style={{
                width: 31,
                height: 31,
                borderRadius: "50%",
                background: "#f2f5f7",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 16,
                color: "#7c8892",
              }}
            >
              {i + 1}
            </span>
            <span
              style={{ fontSize: 25, fontWeight: 500, letterSpacing: -0.5 }}
            >
              {text}
            </span>
          </div>
        ),
      )}
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 577,
          fontSize: 16,
          color: "#98a0a8",
        }}
      >
        Sample decision · AI-simulated advisers
      </div>
    </div>
  );
}
function Close() {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: fade(f, 506, 535),
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        translate: `0 ${move(f, 506, 541, 20, 0)}px`,
      }}
    >
      <div
        style={{
          fontSize: 130,
          fontWeight: 700,
          letterSpacing: -8,
          lineHeight: 1.04,
        }}
      >
        Boardroom
      </div>
      <div
        style={{
          fontSize: 44,
          letterSpacing: -1.3,
          color: "#687580",
          marginTop: 24,
        }}
      >
        Your board. Your call.
      </div>
      <div
        style={{
          fontSize: 34,
          marginTop: 66,
          borderBottom: "1px solid #b9c5cd",
          paddingBottom: 10,
          fontWeight: 500,
          letterSpacing: -0.7,
        }}
      >
        boardmeet.ing <span style={{ marginLeft: 16 }}>↗</span>
      </div>
      <div
        style={{
          position: "absolute",
          bottom: 69,
          fontSize: 17,
          color: "#8c98a2",
        }}
      >
        Your AI board of directors
      </div>
    </div>
  );
}
export const Sizzle = ({ withAudio = true }: { withAudio?: boolean }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill
      style={{ color: ink, fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <World />
      <div
        style={{
          position: "absolute",
          left: 210,
          top: 70,
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: -1.1,
          opacity: 1 - fade(f, 502, 525),
        }}
      >
        Boardroom
      </div>
      <Heading />
      <div
        style={{
          position: "absolute",
          left: 210,
          top: 330,
          width: 1500,
          height: 635,
          borderRadius: 25,
          background: "#ffffffec",
          border: "1px solid #ffffff",
          boxShadow: "0 35px 60px -18px #243b562c, 0 5px 13px #243b560b",
          overflow: "hidden",
          opacity: fade(f, 0, 18) * (1 - fade(f, 501, 531)),
          translate: `0 ${interpolate(f, [0, 34], [28, 0], { ...opt, easing: soft }) + move(f, 501, 536, 0, 35)}px`,
          scale: 1 - move(f, 501, 536, 0, 0.045),
          transformOrigin: "50% 60%",
        }}
      >
        <Header />
        <Setup />
        <Meeting />
        <Memo />
        <SharedPortraits />
      </div>
      <div
        style={{
          position: "absolute",
          left: 214,
          bottom: 50,
          fontSize: 15,
          color: "#8a97a3",
          opacity: fade(f, 22, 42) * (1 - fade(f, 502, 525)),
        }}
      >
        AI-simulated advisers · Illustrative product walkthrough
      </div>
      <Close />
      {withAudio && <Audio src={staticFile("audio/sizzle-mix.wav")} />}
    </AbsoluteFill>
  );
};
