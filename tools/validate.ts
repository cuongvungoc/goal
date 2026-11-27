import { createCareer } from '../src/domain/career';
import { validateCareer,validateContent } from '../src/domain/validation';
import { CAMPAIGN, campaignOpponent,leagueOpponents } from '../src/content/opponents';
import { validateTeam } from '../src/domain/validation';
validateContent();validateCareer(createCareer('CLB Kiểm chứng','validation'));CAMPAIGN.forEach(n=>validateTeam(campaignOpponent(n.nodeId)));for(let tier=0;tier<3;tier++)leagueOpponents(tier).forEach(t=>validateTeam(t));console.log('OK: 500 real templates + frozen legacy compatibility, 20 campaign opponents, 3 × 7 league NPCs, initial career, all formulas and formations');
