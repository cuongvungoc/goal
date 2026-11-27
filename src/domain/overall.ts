import { CONFIG } from '../content/config';
import { OVERALL_WEIGHTS, type OverallTerm } from '../content/overall-config';
import { TEMPLATE_BY_ID } from '../content/players';
import { positionFactor, weighted } from './team';
import type { Player, Position } from './types';

/** Pure derived display data. Raw attrs only; no state, cached field or engine input. */
export function rawOverall(player:Player,position:Position):number {
 const a=player.attrs,w=CONFIG.weights;
 const defender=['LB','CB','RB'].includes(position),forward=['ST','LW','RW'].includes(position);
 const terms:Record<OverallTerm,number>={
  attack:weighted(a,forward?w.forwardAttack:defender?w.defenderAttack:w.midfieldAttack),
  defense:weighted(a,defender?w.defenderDefense:w.defense),normal:weighted(a,w.normal),header:weighted(a,w.header),
  reflexes:a.reflexes,handling:a.handling,aerial:a.aerial,dribbling:a.dribbling,pace:a.pace,passing:a.passing,
 };
 return (Object.entries(OVERALL_WEIGHTS[position]) as [OverallTerm,number][]).reduce((sum,[key,weight])=>sum+terms[key]*weight,0);
}
export function overall(player:Player):number {return Math.round(rawOverall(player,TEMPLATE_BY_ID[player.templateId].positions[0]));}
export function effectiveOverall(player:Player,position:Position):number {
 return Math.round(rawOverall(player,position)*positionFactor(player,position)*(CONFIG.stamina.floor+CONFIG.stamina.scale*player.stamina/100));
}
