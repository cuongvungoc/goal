import { writeFileSync,mkdirSync } from 'node:fs';
import { TEMPLATES,PLAYER_DATA_VERSION,RATING_VERSION } from '../src/content/players';
import { ATTRS } from '../src/domain/types';
import { instance } from '../src/content/players';
import { overall } from '../src/domain/overall';
import { validateContent } from '../src/domain/validation';

validateContent();mkdirSync('docs/content',{recursive:true});
const header=['templateId','name','country','sourceClub','sourceGroup','group','naturalPosition','secondaryPositions','OVR','unlockLevel','buyPrice','style',...ATTRS.map(a=>`base_${a}`),...ATTRS.map(a=>`cap_${a}`),'sourceUrl'];
const rows=TEMPLATES.map(t=>[t.templateId,t.name,t.provenance!.country,t.provenance!.sourceClub,t.provenance!.sourceGroup,t.group,t.positions[0],t.positions.slice(1).join('/'),overall(instance(t.templateId,'export')),t.unlockLevel,t.buyPrice,t.style,...ATTRS.map(a=>t.baseAttrs[a]),...ATTRS.map(a=>t.caps[a]),t.provenance!.sourceUrl]);
const csv=(row:(string|number)[])=>row.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',');
writeFileSync('docs/content/player-ratings-v2.csv','\uFEFF'+[header,...rows].map(csv).join('\n')+'\n');
const summary={contentVersion:PLAYER_DATA_VERSION,ratingVersion:RATING_VERSION,count:TEMPLATES.length,groups:Object.fromEntries(['GK','DEF','MID','FWD'].map(g=>[g,TEMPLATES.filter(t=>t.group===g).length])),positions:Object.fromEntries([...new Set(TEMPLATES.map(t=>t.positions[0]))].sort().map(pos=>[pos,TEMPLATES.filter(t=>t.positions[0]===pos).length])),tiers:[1,3,5,8].map(level=>{const entries=rows.filter(r=>r[9]===level),values=entries.map(r=>Number(r[8]));return {unlockLevel:level,count:values.length,minOVR:Math.min(...values),maxOVR:Math.max(...values)};})};
writeFileSync('docs/content/summary-v2.json',JSON.stringify(summary,null,2)+'\n');console.log(JSON.stringify(summary));
