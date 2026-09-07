import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {CornerBrand,Disclosure,Surface,EmbeddedSurface,ease} from './design';
// One surface survives briefing, discussion, and memo. The camera follows the click.
export function MeetingStage({children,click,boardAt,memoAt}:{children:React.ReactNode;click:number;boardAt:number;memoAt:number}){
 const f=useCurrentFrame();
 const scale=interpolate(f,[click-18,click+2,boardAt+18],[1,1.075,1],ease);
 return <><CornerBrand/><Disclosure/><AbsoluteFill><Surface cameraScale={scale} step={f>=memoAt?2:f>=boardAt?1:0}><EmbeddedSurface.Provider value={true}>{children}</EmbeddedSurface.Provider></Surface></AbsoluteFill></>;
}
