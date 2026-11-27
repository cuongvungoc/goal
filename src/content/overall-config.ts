import type { Position } from '../domain/types';
export type OverallTerm = 'attack'|'defense'|'normal'|'header'|'reflexes'|'handling'|'aerial'|'dribbling'|'pace'|'passing';
/** Display rating v1.0.0. These coefficients are never read by the match engine. */
export const OVERALL_WEIGHTS: Record<Position,Partial<Record<OverallTerm,number>>> = {
 GK:{reflexes:.545,handling:.305,aerial:.15},CB:{defense:1},
 LB:{defense:.7,attack:.3},RB:{defense:.7,attack:.3},CDM:{defense:.7,attack:.3},
 CM:{attack:.5,defense:.5},LM:{attack:.7,defense:.3},RM:{attack:.7,defense:.3},
 ST:{attack:.5,normal:.35,header:.15},
 LW:{attack:.6,dribbling:.16,pace:.14,passing:.1},RW:{attack:.6,dribbling:.16,pace:.14,passing:.1},
};
