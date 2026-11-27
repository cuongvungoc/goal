import type { Fixture, Season, Standing } from './types';
export function schedule(clubs:string[],seasonId:string):Fixture[] {
 if(clubs.length!==8||new Set(clubs).size!==8)throw new Error('Giải cần đúng 8 CLB');
 const ring=[...clubs],first:Fixture[]=[];
 for(let r=0;r<7;r++){
  for(let i=0;i<4;i++){const [home,away]=(r+i)%2===0?[ring[i],ring[7-i]]:[ring[7-i],ring[i]];first.push({id:`${seasonId}:${r+1}:${i}`,round:r+1,home,away});}
  ring.splice(1,0,ring.pop()!);
 }
 return [...first,...first.map((f,i)=>({id:`${seasonId}:${8+Math.floor(i/4)}:${i%4}`,round:f.round+7,home:f.away,away:f.home}))];
}
export function standings(season:Season):Standing[] {
 const rows=new Map<string,Standing>();season.fixtures.forEach(f=>[f.home,f.away].forEach(id=>{if(!rows.has(id))rows.set(id,{clubId:id,played:0,points:0,gf:0,ga:0});}));
 season.fixtures.forEach(f=>{if(!f.score)return;const h=rows.get(f.home)!,a=rows.get(f.away)!,[x,y]=f.score;h.played++;a.played++;h.gf+=x;h.ga+=y;a.gf+=y;a.ga+=x;h.points+=x>y?3:x===y?1:0;a.points+=y>x?3:x===y?1:0;});
 return [...rows.values()].sort((a,b)=>b.points-a.points||(b.gf-b.ga)-(a.gf-a.ga)||b.gf-a.gf||a.clubId.localeCompare(b.clubId));
}
