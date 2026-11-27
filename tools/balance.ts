import { writeFileSync, mkdirSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { VERSIONS } from '../src/content/config';
import { opponent } from '../src/content/opponents';
import { TEMPLATE_BY_ID } from '../src/content/players';
import { ATTRS, type Team } from '../src/domain/types';
import { autoLineup } from '../src/domain/team';
import { complete, createMatch } from '../src/engine/match';
const count=Number(process.env.BALANCE_SEEDS??10000);
if(!Number.isSafeInteger(count)||count<1)throw new Error('BALANCE_SEEDS phải là số nguyên dương');
function base(id:string):Team{const t=opponent(id,id,52,0);for(const p of t.roster)for(const a of ATTRS)p.attrs[a]=Math.min(42,TEMPLATE_BY_ID[p.templateId].caps[a]);t.tactics={attack:'possession',defense:'wide',mentality:'balanced'};return autoLineup(t);}
const scenarios:{name:string;description:string;configure:(a:Team,b:Team)=>void}[]=[
 {name:'equal',description:'Hai đội bằng nhau, kiểm soát / khóa biên, không khắc chế',configure:()=>{}},
 {name:'stronger-10',description:'Đội A +10 mỗi thuộc tính trong trần; hai đội khỏe',configure:a=>{for(const p of a.roster)for(const key of ATTRS)p.attrs[key]=Math.min(TEMPLATE_BY_ID[p.templateId].caps[key],p.attrs[key]+10);}},
 {name:'counter-favorable',description:'A kiểm soát gặp B lùi sâu (+0.08); B trực diện gặp A áp sát (0)',configure:(a,b)=>{a.tactics.defense='press';b.tactics.attack='direct';b.tactics.defense='deep';}},
 {name:'counter-unfavorable',description:'A kiểm soát gặp B áp sát (-0.08); B trực diện gặp A áp sát (0)',configure:(a,b)=>{a.tactics.defense='press';b.tactics.attack='direct';b.tactics.defense='press';}},
 {name:'header-wings',description:'Tiền đạo A đánh đầu 65, dứt điểm 32, dùng hai cánh; B trực diện / lùi sâu (trung tính)',configure:(a,b)=>{a.tactics.attack='wings';a.tactics.defense='press';b.tactics.attack='direct';b.tactics.defense='deep';for(const id of a.lineup.slice(9)){const p=a.roster.find(p=>p.playerId===id)!;p.attrs.heading=Math.min(65,TEMPLATE_BY_ID[p.templateId].caps.heading);p.attrs.strength=Math.min(60,TEMPLATE_BY_ID[p.templateId].caps.strength);p.attrs.finishing=32;}}},
 {name:'header-possession',description:'Cùng tiền đạo đánh đầu như header-wings, dùng kiểm soát; B đổi khóa biên giữ trung tính',configure:(a,b)=>{a.tactics.defense='press';b.tactics.attack='direct';b.tactics.defense='wide';for(const id of a.lineup.slice(9)){const p=a.roster.find(p=>p.playerId===id)!;p.attrs.heading=Math.min(65,TEMPLATE_BY_ID[p.templateId].caps.heading);p.attrs.strength=Math.min(60,TEMPLATE_BY_ID[p.templateId].caps.strength);p.attrs.finishing=32;}}},
 {name:'tired',description:'A thể lực 35 so với B thể lực 100, mọi thuộc tính bằng nhau',configure:a=>{a.roster.forEach(p=>p.stamina=35);}},
];
function clusterCI(sum:number,sumSquares:number,n:number,proportion=false):[number,number]{const mean=sum/n,variance=n>1?Math.max(0,(sumSquares-sum*sum/n)/(n-1)):0,half=1.96*Math.sqrt(variance/n);return [proportion?Math.max(0,mean-half):mean-half,proportion?Math.min(1,mean+half):mean+half];}
const results:unknown[]=[];const start=performance.now();mkdirSync('docs/reports',{recursive:true});
for(const scenario of scenarios){const a=base('A'),b=base('B');scenario.configure(a,b);const stats={wins:0,draws:0,losses:0,goalsFor:0,goalsAgainst:0,totalSquared:0,homeWins:0,awayWins:0};const st=performance.now();const cluster={win:0,draw:0,loss:0,goals:0,winSquares:0,drawSquares:0,lossSquares:0,goalSquares:0,sideDelta:0,sideDeltaSquares:0};
 for(let seed=1;seed<=count;seed++){
  const pair={win:0,draw:0,loss:0,goals:0,sideDelta:0};
  for(let side=0;side<2;side++){const r=complete(createMatch('balance','friendly',side?[b,a]:[a,b],seed));const x=r.score[side],y=r.score[1-side];pair.goals+=(x+y)/2;if(x>y){pair.win+=.5;pair.sideDelta+=side?-1:1;stats.wins++;if(side)stats.awayWins++;else stats.homeWins++;}else if(x===y){pair.draw+=.5;stats.draws++;}else{pair.loss+=.5;stats.losses++;}stats.goalsFor+=x;stats.goalsAgainst+=y;stats.totalSquared+=(x+y)**2;}
  cluster.win+=pair.win;cluster.draw+=pair.draw;cluster.loss+=pair.loss;cluster.goals+=pair.goals;cluster.winSquares+=pair.win**2;cluster.drawSquares+=pair.draw**2;cluster.lossSquares+=pair.loss**2;cluster.goalSquares+=pair.goals**2;cluster.sideDelta+=pair.sideDelta;cluster.sideDeltaSquares+=pair.sideDelta**2;
  if(seed%2000===0)console.log(`${scenario.name}: ${seed}/${count} paired seeds`);
 }
 const n=count*2,mean=(stats.goalsFor+stats.goalsAgainst)/n;
 const result={scenario:scenario.name,description:scenario.description,seeds:[1,count],pairedSides:true,matches:n,win:stats.wins/n,draw:stats.draws/n,loss:stats.losses/n,winCI95:clusterCI(cluster.win,cluster.winSquares,count,true),drawCI95:clusterCI(cluster.draw,cluster.drawSquares,count,true),lossCI95:clusterCI(cluster.loss,cluster.lossSquares,count,true),goalsFor:stats.goalsFor/n,goalsAgainst:stats.goalsAgainst/n,totalGoals:mean,totalGoalsCI95:clusterCI(cluster.goals,cluster.goalSquares,count),sideWinDeltaCI95:clusterCI(cluster.sideDelta,cluster.sideDeltaSquares,count),focalWinAsHome:stats.homeWins/count,focalWinAsAway:stats.awayWins/count,seconds:(performance.now()-st)/1000,snapshot:[a,b]};
 results.push(result);writeFileSync('docs/reports/balance.json',JSON.stringify({versions:VERSIONS,count,prng:'xorshift32',confidence:'Normal 95% CI from independent seed clusters (two swapped matches per cluster), using sample variance with n-1 denominator; probabilities clipped to [0,1]. Side delta uses paired wins per seed.',results,elapsedSeconds:(performance.now()-start)/1000},null,2));console.log(`${scenario.name}: W ${result.win.toFixed(4)} D ${result.draw.toFixed(4)} L ${result.loss.toFixed(4)} goals ${mean.toFixed(3)}`);
}
console.log(`Saved docs/reports/balance.json in ${((performance.now()-start)/1000).toFixed(1)}s`);
