import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync,copyFileSync,writeFileSync} from 'node:fs';
const rough=process.argv[2]==='rough';
const selected=process.argv[3] || 'all';
const cuts=[['Teaser10',10,'teaser-10s'],['Product20',20,'product-20s'],['Complete30',30,'complete-30s']].filter(([id])=>selected==='all'||selected===id);
if(!cuts.length) throw Error('Choose Teaser10, Product20, Complete30, or all.');
mkdirSync('renders',{recursive:true});
for(const [id,seconds,name] of cuts){
 const stem=`renders/${name}${rough?'-rough':''}`,master=`${stem}-silent.mp4`,output=`${stem}.mp4`,log=[];
 function run(cmd,args){const r=spawnSync(cmd,args,{encoding:'utf8',timeout:300000});log.push([cmd,...args].join(' '),r.stdout||'',r.stderr||'');writeFileSync(`${stem}.log`,log.join('\n'));if(r.error||r.status!==0)throw(r.error||Error(`Render failed. See ${stem}.log`));}
 run('./node_modules/.bin/remotion',['render','src/index.ts',id,master,'--props={"withAudio":false}','--codec=h264','--muted',`--crf=${rough?23:18}`,'--pixel-format=yuv420p','--image-format=png','--color-space=bt709','--concurrency=4','--log=error',...(rough?['--scale=0.5']:[])]);
 const audio=`public/audio/mix-${seconds}.wav`;
 if(existsSync(audio))run('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',master,'-i',audio,'-map','0:v:0','-map','1:a:0','-c:v','copy','-c:a','aac','-b:a','192k','-t',String(seconds),'-movflags','+faststart',output]);
 else {copyFileSync(master,output);console.log(`Audio absent: ${output} is silent.`);}
 console.log(output);
}
