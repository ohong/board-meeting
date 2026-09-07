import React, {useEffect,useState} from 'react';
import {AbsoluteFill,Sequence,staticFile,delayRender,continueRender} from 'remotion';
import {Audio} from '@remotion/media';
import {Opening} from './scenes/Opening';
import {Advisers} from './scenes/Advisers';
import {Evidence} from './scenes/Evidence';
import {Brief} from './scenes/Brief';
import {BoardTurn} from './scenes/BoardTurn';
import {Memo} from './scenes/Memo';
import {Close} from './scenes/Close';
import './style.css';
import {MeetingStage} from './MeetingStage';
export type FilmProps={withAudio:boolean};
const Base=({children,seconds,withAudio}:{children:React.ReactNode;seconds:number;withAudio:boolean})=>{
 const [handle]=useState(()=>delayRender('Load local Inter'));
 useEffect(()=>{const font=new FontFace('BoardSans',`url(${staticFile('fonts/inter-latin.woff2')})`,{weight:'100 900'});font.load().then(loaded=>{(document.fonts as unknown as {add:(font:FontFace)=>void}).add(loaded);continueRender(handle);});},[handle]);
 return <AbsoluteFill style={{background:'#fcfcfc',fontFamily:'BoardSans, Arial, sans-serif',color:'#252525',fontWeight:400}}>{children}{withAudio?<Audio src={staticFile(`audio/mix-${seconds}.wav`)}/>:null}</AbsoluteFill>;
};
export const Product20=({withAudio=false}:FilmProps)=><Base seconds={20} withAudio={withAudio}>
<Sequence from={0} durationInFrames={90} name="Example decision — the hook"><Opening/></Sequence>
<Sequence from={90} durationInFrames={54} name="Gather your AI board"><Advisers duration={54}/></Sequence>
<Sequence from={144} durationInFrames={381} name="Decision becomes an executive memo"><MeetingStage click={81} boardAt={102} memoAt={282}>
<Sequence from={0} durationInFrames={102} name="Brief and start"><Brief click={81} settled/></Sequence>
<Sequence from={102} durationInFrames={90} name="DHH challenges value"><BoardTurn person={0} support/></Sequence>
<Sequence from={192} durationInFrames={90} name="Doug challenges focus"><BoardTurn person={1}/></Sequence>
<Sequence from={282} durationInFrames={99} name="Executive Memo payoff"><Memo/></Sequence>
</MeetingStage></Sequence>
<Sequence from={525} durationInFrames={75} name="Your board. Your call."><Close/></Sequence>
</Base>;
export const Complete30=({withAudio=false}:FilmProps)=><Base seconds={30} withAudio={withAudio}>
<Sequence from={0} durationInFrames={96} name="Example decision — the hook"><Opening/></Sequence>
<Sequence from={96} durationInFrames={90} name="Evidence in the decision brief"><Evidence/></Sequence>
<Sequence from={186} durationInFrames={90} name="Choose your AI advisers"><Advisers duration={90}/></Sequence>
<Sequence from={276} durationInFrames={534} name="One decision surface"><MeetingStage click={86} boardAt={108} memoAt={402}>
<Sequence from={0} durationInFrames={108} name="Brief and start"><Brief click={86} settled/></Sequence>
<Sequence from={108} durationInFrames={102} name="DHH — value"><BoardTurn person={0} support/></Sequence>
<Sequence from={210} durationInFrames={102} name="Doug — focus"><BoardTurn person={1}/></Sequence>
<Sequence from={312} durationInFrames={90} name="Lulu — positioning"><BoardTurn person={2}/></Sequence>
<Sequence from={402} durationInFrames={132} name="Executive Memo and next steps"><Memo long/></Sequence>
</MeetingStage></Sequence>
<Sequence from={810} durationInFrames={90} name="Your board. Your call."><Close/></Sequence>
</Base>;
// This edit has its own pacing and proof selection. It does not accelerate longer cuts.
export const Teaser10=({withAudio=false}:FilmProps)=><Base seconds={10} withAudio={withAudio}>
<Sequence from={0} durationInFrames={66} name="Your core feature"><Opening short/></Sequence>
<Sequence from={66} durationInFrames={174} name="Question to next move"><MeetingStage click={79} boardAt={102} memoAt={102}>
<Sequence from={0} durationInFrames={102} name="A question for three AI advisers"><Brief click={79} compact/></Sequence>
<Sequence from={102} durationInFrames={72} name="The next move"><Memo short/></Sequence>
</MeetingStage></Sequence>
<Sequence from={240} durationInFrames={60} name="Boardroom"><Close/></Sequence>
</Base>;
