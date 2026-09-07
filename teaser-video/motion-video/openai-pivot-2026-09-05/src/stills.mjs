import {spawnSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
mkdirSync('storyboard',{recursive:true});
for(const [name,frame] of [['opening',55],['brief',198],['proof-dhh',289],['memo',479],['close',575]]){
 const output=`storyboard/${name}.png`;
 const r=spawnSync('./node_modules/.bin/remotion',['still','src/index.ts','Product20',output,`--frame=${frame}`,'--props={"withAudio":false}','--log=error'],{stdio:'inherit',timeout:300000});
 if(r.error||r.status!==0)throw(r.error||Error(`Failed ${output}`));
 console.log(output);
}
