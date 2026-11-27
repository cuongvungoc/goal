import type { Attack, Attr, Defense, Formation, Mentality, Position } from '../domain/types';
export const VERSIONS = { engine: '1.0.1', balance: '1.0.0', content: '2.0.0', prng: 'xorshift32' };
export const CONFIG = {
 initialMoney: 40000, minRoster: 16, maxRoster: 22, ticks: 90, halftime: 45, bench: 5, maxSubs: 3,
 trainingFee: 300, trainingTurns: 3, facilityCosts: [0,5000,12000], tp: [3,4,5],
 restRecovery: 30, matchRecovery: 12, marketEvery: 3, sellRatio: .6,
 rewards: [1200,800,500], xp: [80,50,30], firstWinMoney: 2000, firstWinXP: 100, matchFee: 200,
 seasonRewards: [5000,3500,2000,1000], regionLevels: [1,3,5,7],
 momentum: { base: 9, ratio: .45, min: .65, max: 1.45, threshold: 100 },
 position: { natural: 1, secondary: .9, other: .75 }, stamina: { floor: .7, scale: .3 },
 build: { base: .74, scale: .003, min: .35, max: .93 }, target: { base: .62, scale: .004, min: .20, max: .90 }, goal: { base: .30, scale: .004, min: .08, max: .75 },
 weights: {
 forwardAttack: { finishing: .45, dribbling: .25, positioning: .30 }, midfieldAttack: { passing: .45, dribbling: .25, positioning: .30 }, defenderAttack: { passing: .4, pace: .3, positioning: .3 },
 defense: { tackling: .4, marking: .4, positioning: .2 }, defenderDefense: { tackling: .45, marking: .35, positioning: .2 },
 creative: { passing: .55, dribbling: .25, positioning: .2 }, guard: { tackling: .5, marking: .3, positioning: .2 },
 normal: { finishing: .65, positioning: .2, pace: .15 }, header: { heading: .6, strength: .25, positioning: .15 }, coverage: { marking: .6, positioning: .4 },
 keeperNormal: { reflexes: .65, handling: .35 }, keeperHeader: { aerial: .5, reflexes: .3, handling: .2 },
 } satisfies Record<string,Partial<Record<Attr,number>>>,
};
export const FORMATIONS: Record<Formation, Position[]> = {
 '4-4-2': ['GK','LB','CB','CB','RB','LM','CM','CM','RM','ST','ST'],
 '4-3-3': ['GK','LB','CB','CB','RB','CDM','CM','CM','LW','ST','RW'],
 '5-4-1': ['GK','LB','CB','CB','CB','RB','LM','CM','CM','RM','ST'],
};
export const COUNTER: Record<Attack,Record<Defense,number>> = { possession:{press:-.08,deep:.08,wide:0}, wings:{press:.08,deep:0,wide:-.08}, direct:{press:0,deep:-.08,wide:.08} };
export const MENTALITY: Record<Mentality,{rate:number;drain:number}> = { cautious:{rate:-.06,drain:18},balanced:{rate:0,drain:22},aggressive:{rate:.06,drain:28} };
export const HEADER_RATE: Record<Attack,number> = { possession:.15,wings:.55,direct:.2 };
export const SHOOT_WEIGHT: Record<Position,number> = { GK:0,ST:.25,LW:.13,RW:.13,LM:.10,RM:.10,CM:.08,CDM:.05,LB:.04,RB:.04,CB:.02 };
export const PASS_WEIGHT: Record<Position,number> = { GK:0,ST:1,LW:3,RW:3,LM:3,RM:3,CM:3,CDM:2,LB:2,RB:2,CB:1 };
export const WIDE: Position[] = ['LM','RM','LW','RW','LB','RB'];
export const LABELS = {
 attack: { possession:'Kiểm soát', wings:'Hai cánh', direct:'Trực diện' },
 defense: { press:'Áp sát', deep:'Lùi sâu', wide:'Khóa biên' },
 mentality: { cautious:'Thận trọng', balanced:'Cân bằng', aggressive:'Dâng cao' },
 attrs: { finishing:'Dứt điểm',passing:'Chuyền bóng',dribbling:'Rê bóng',pace:'Tốc độ',heading:'Đánh đầu',tackling:'Tranh chấp',marking:'Kèm người',strength:'Sức mạnh',positioning:'Chọn vị trí',reflexes:'Phản xạ',handling:'Bắt bóng',aerial:'Không chiến' },
 groups: { GK:'Thủ môn',DEF:'Hậu vệ',MID:'Tiền vệ',FWD:'Tiền đạo' },
};
export const REGIONS = ['Đồng cỏ khởi đầu','Đường ven biển','Cao nguyên thử thách','Thành phố ánh sáng'];
export const QUESTS = ['Tạo CLB','So sánh hai tiền đạo','Xếp đội hợp lệ','Chọn chiến thuật','Đá giao hữu','Huấn luyện miễn phí','Quyết toán trận đầu','Khám phá thị trường'];
export const NPC_NAMES = ['Bến Gió','Sông Lam Ngọc','Đồi Thông','Cảng Bình Minh','Sao Cao Nguyên','Thành Phố Mới','Hải Đăng'];
