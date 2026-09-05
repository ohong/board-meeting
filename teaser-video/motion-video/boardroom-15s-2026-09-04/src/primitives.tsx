import React from "react";
import {
  AbsoluteFill,
  Img,
  staticFile,
  useCurrentFrame,
  interpolate,
  Easing,
} from "remotion";
export const ease = Easing.bezier(0.16, 1, 0.3, 1);
export const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
  easing: ease,
} as const;
export const shots = {
  choose: "01-choose-your-board.png",
  lead: "03-you-chair-the-meeting.png",
  agent: "04-bring-your-agent.png",
  memo: "05-leave-with-a-plan.png",
};
export type Shot = keyof typeof shots;
const dims = {
  choose: [1586, 992],
  lead: [1536, 1024],
  agent: [1536, 1024],
  memo: [1536, 1024],
};
/** Source pixels stay intact: a crop is a CSS viewport over the original image. */
export const Crop = ({
  shot,
  rect,
  width,
  style = {},
}: {
  shot: Shot;
  rect: [number, number, number, number];
  width: number;
  style?: React.CSSProperties;
}) => {
  const [x, y, w, h] = rect;
  const scale = width / w;
  return (
    <div
      style={{
        position: "relative",
        width,
        height: h * scale,
        overflow: "hidden",
        ...style,
      }}
    >
      <Img
        src={staticFile("images/" + shots[shot])}
        style={{
          position: "absolute",
          width: dims[shot][0] * scale,
          height: dims[shot][1] * scale,
          left: -x * scale,
          top: -y * scale,
          maxWidth: "none",
        }}
      />
    </div>
  );
};
export const StoneWorld = ({ closing = false }: { closing?: boolean }) => (
  <AbsoluteFill
    style={{
      background: "linear-gradient(125deg,#f0f4f7 0%,#e6edf3 48%,#f7f6f2 100%)",
    }}
  >
    <Crop
      shot="choose"
      rect={[0, 130, 310, 780]}
      width={660}
      style={{
        position: "absolute",
        left: -180,
        top: closing ? 80 : 300,
        opacity: 0.6,
        maskImage:
          "linear-gradient(to right,black 55%,transparent),linear-gradient(to bottom,transparent,black 16%)",
        maskComposite: "intersect",
      }}
    />
    <Crop
      shot="choose"
      rect={[1276, 210, 310, 700]}
      width={625}
      style={{
        position: "absolute",
        right: -245,
        top: closing ? 250 : 420,
        opacity: 0.65,
        maskImage:
          "linear-gradient(to left,black 55%,transparent),linear-gradient(to bottom,transparent,black 16%)",
        maskComposite: "intersect",
      }}
    />
    <AbsoluteFill
      style={{
        background:
          "linear-gradient(180deg,rgba(238,243,247,.48) 0%,rgba(238,243,247,.08) 65%,rgba(250,248,243,.25) 100%)",
      }}
    />
  </AbsoluteFill>
);
export const Brand = ({ step }: { step: string }) => (
  <>
    <div
      style={{
        position: "absolute",
        left: 104,
        top: 74,
        fontSize: 33,
        fontWeight: 700,
        letterSpacing: -1.5,
      }}
    >
      Boardroom
    </div>
    <div
      style={{
        position: "absolute",
        left: 104,
        bottom: 58,
        fontSize: 18,
        fontWeight: 600,
        letterSpacing: 3,
        color: "#737b84",
      }}
    >
      {step}
    </div>
  </>
);
export const Headline = ({
  children,
  subtitle,
  size = 102,
}: {
  children: React.ReactNode;
  subtitle?: string;
  size?: number;
}) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left: 104,
        top: 265,
        width: 630,
        translate: `0 ${interpolate(f, [0, 20], [32, 0], clamp)}px`,
        opacity: interpolate(f, [0, 12], [0, 1], clamp),
      }}
    >
      <div
        style={{
          fontSize: size,
          lineHeight: 0.99,
          fontWeight: 700,
          letterSpacing: -6,
        }}
      >
        {children}
      </div>
      {subtitle && (
        <div
          style={{
            marginTop: 32,
            fontSize: 34,
            lineHeight: 1.25,
            color: "#69727c",
            fontWeight: 400,
            letterSpacing: -0.6,
            maxWidth: 500,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};
export const Window = ({
  children,
  left = 760,
  top = 242,
  delay = 0,
}: {
  children: React.ReactNode;
  left?: number;
  top?: number;
  delay?: number;
}) => {
  const f = useCurrentFrame();
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        translate: `${interpolate(f, [delay, delay + 25], [125, 0], clamp)}px ${interpolate(f, [delay, delay + 25], [18, 0], clamp)}px`,
        scale: interpolate(f, [delay, delay + 25], [0.97, 1], clamp),
        opacity: interpolate(f, [delay, delay + 12], [0, 1], clamp),
        borderRadius: 22,
        boxShadow: "0 28px 58px -18px rgba(38,49,61,0.27)",
      }}
    >
      {children}
    </div>
  );
};
export const Stage = ({
  children,
  step,
}: {
  children: React.ReactNode;
  step: string;
}) => (
  <AbsoluteFill>
    <StoneWorld />
    <Brand step={step} />
    {children}
  </AbsoluteFill>
);
