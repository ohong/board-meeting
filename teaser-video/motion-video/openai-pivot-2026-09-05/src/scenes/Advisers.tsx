import React from 'react';
import {interpolate,useCurrentFrame} from 'remotion';
import {CornerBrand,Disclosure,Portrait,Reveal,ease,people,muted} from '../design';
import {Brief} from './Brief';
export function Advisers({duration=90}:{duration?:number}){
 const f=useCurrentFrame(),move=duration-18;
 return <><CornerBrand/><Disclosure/>
 <div style={{opacity:interpolate(f,[move+7,duration-1],[0,1],ease)}}><Brief click={999}/></div>
 <div style={{position:'absolute',left:150,top:273,width:1620,textAlign:'center',fontSize:115,letterSpacing:-5,fontWeight:500,opacity:interpolate(f,[move,move+10],[1,0],ease)}}><Reveal>Bring it to your board.</Reveal></div>
 {people.map((p,i)=><div key={p.short} style={{position:'absolute',left:interpolate(f,[move,duration-1],[465+i*395,1277],ease),top:interpolate(f,[move,duration-1],[532,469+i*102],ease),width:210,textAlign:'center',translate:`${interpolate(f,[0,23],[(1-i)*170,0],ease)}px ${interpolate(f,[i*3,20+i*3],[75,0],ease)}px`,opacity:interpolate(f,[i*3,15+i*3,duration-5,duration-1],[0,1,1,0],ease)}}><Portrait person={i} size={interpolate(f,[move,duration-1],[210,66],ease)}/><div style={{opacity:interpolate(f,[move,move+7],[1,0],ease)}}><div style={{fontSize:39,marginTop:25,fontWeight:500,letterSpacing:-1}}>{p.short}</div><div style={{fontSize:26,color:muted,marginTop:7}}>{p.role}</div></div></div>)}</>;
}
