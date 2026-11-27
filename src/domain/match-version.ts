import { VERSIONS } from '../content/config';
import type { MatchSession } from './types';

/** Content 1.0.1 uses immutable legacy templates; simulation arithmetic is unchanged. */
export function supportsMatchSnapshot(s:MatchSession):boolean {
 if(!s.versions||s.versions.engine!==VERSIONS.engine||s.versions.balance!==VERSIONS.balance||s.versions.prng!==VERSIONS.prng)return false;
 if(s.versions.content===VERSIONS.content)return true;
 return s.versions.content==='1.0.1'&&[...s.initial,...s.teams].every(t=>t.roster.every(p=>/^(gk|def|mid|fwd)-[0-9]+$/.test(p.templateId)));
}
