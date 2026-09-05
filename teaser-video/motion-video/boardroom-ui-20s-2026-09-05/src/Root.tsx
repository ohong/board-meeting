import React from "react";
import { Composition } from "remotion";
import { Sizzle } from "./Sizzle";
import "./style.css";
export const Root = () => (
  <Composition
    id="BoardroomWebsite"
    component={Sizzle}
    width={1920}
    height={1080}
    fps={30}
    durationInFrames={600}
    defaultProps={{ withAudio: true }}
  />
);
