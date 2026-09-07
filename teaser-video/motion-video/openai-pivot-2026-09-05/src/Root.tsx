import React from 'react';
import {Composition} from 'remotion';
import {Teaser10,Product20,Complete30} from './Films';
export const Root=()=> <><Composition id="Teaser10" component={Teaser10} durationInFrames={300} width={1920} height={1080} fps={30} defaultProps={{withAudio:false}}/><Composition id="Product20" component={Product20} durationInFrames={600} width={1920} height={1080} fps={30} defaultProps={{withAudio:false}}/><Composition id="Complete30" component={Complete30} durationInFrames={900} width={1920} height={1080} fps={30} defaultProps={{withAudio:false}}/></>;
