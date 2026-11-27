// Frozen content 1.0.1. Retained solely for existing saves and historical match snapshots.
import { ATTRS, type Attributes, type Group, type Player, type PlayerTemplate, type Position } from '../domain/types';
const names = {
 GK:['An Khang','Bảo Sơn','Huy Lâm','Đức Ngạn','Minh Triều','Tuấn Phong','Vũ Bách','Quang Hải Đăng'],
 DEF:['Lê Thanh Tùng','Trần Vĩnh','Phạm Hữu Lộc','Ngô Nam Sơn','Đỗ Tấn Minh','Võ Gia Hưng','Phan Trường An','Hà Việt Khôi','Lý Cao Dương','Bùi Đông Quân','Lương Nhật Vũ','Tạ Bình Nguyên','Chu Kiến Hào','Mai Tùng Bách','Hoàng Đức Lâm','Dương Trọng Nghĩa','Tô Xuân Việt','Đinh Hữu Bằng','Cao Bảo Long','Vương Hạo Nhiên'],
 MID:['Nguyễn Khải','Trịnh Hoài Nam','Lâm Nhật Anh','Võ Nguyên Vũ','Đặng Trung Hiếu','Lê Huy Hoàng','Đỗ Quốc Bảo','Phạm Thiên Ân','Ngô Minh Khoa','Hà Tuấn Kiệt','Bùi Hải Nam','Trần Phú Quý','Mai Anh Quân','Lý Khánh Duy','Phan Đức Huy','Tạ Minh Nhật','Vũ Hồng Phúc','Cao Gia Bảo','Chu Thanh Phong','Hoàng Trí Dũng'],
 FWD:['Lê Kiên','Trần Duy Phong','Phạm Chí Cường','Võ Bảo Khánh','Đỗ Đình Vũ','Hà Quang Vinh','Lâm Đại Dương','Ngô Thiên Long','Bùi Đức Tài','Phan Minh Tú','Cao Trọng Tín','Vũ Anh Hùng'],
};
const positionSets: Record<Group,Position[][]> = { GK:[['GK']],DEF:[['LB','LM','CB'],['CB','CDM'],['CB','RB'],['RB','RM','CB'],['CB','LB']], MID:[['LM','LW','CM'],['CM','CDM'],['CM','RM'],['RM','RW','CM'],['CDM','CB','CM']],FWD:[['ST','LW'],['ST','RW'],['LW','ST','LM'],['RW','ST','RM']] };
const keys: Record<Group,string[]> = { GK:['reflexes','handling','aerial','positioning'], DEF:['tackling','marking','positioning','strength','pace','passing'],MID:['passing','dribbling','positioning','tackling','marking','pace'], FWD:['finishing','dribbling','positioning','pace','heading','strength'] };
export const LEGACY_TEMPLATES: PlayerTemplate[] = (Object.keys(names) as Group[]).flatMap(group => names[group].map((name,i) => {
 const early=group==='GK'?3:group==='FWD'?6:8;const middle=group==='GK'?3:group==='FWD'?3:6;const tier=i<early?0:i<early+middle?1:2;
 const base = 32 + tier * 12;
 const baseAttrs = Object.fromEntries(ATTRS.map((a,j) => [a,Math.max(12,base + ((i*7+j*3)%13)-6-(keys[group].includes(a)?0:15))])) as Attributes;
 // Alternating forwards specialize in heading or movement; all generation is static, without RNG.
 if(group==='FWD') { baseAttrs.heading += i%2===0?8:-5; baseAttrs.finishing += i%2===0?-3:6; }
 if(tier===0)for(const a of ATTRS)if(keys[group].includes(a))baseAttrs[a]=Math.max(28,Math.min(42,baseAttrs[a]));
 const caps = Object.fromEntries(ATTRS.map((a,j) => [a,Math.min(96,baseAttrs[a]+23+((i*3+j*5)%14))])) as Attributes;
 return { templateId:`${group.toLowerCase()}-${i+1}`,name,group,positions:positionSets[group][i%positionSets[group].length],baseAttrs,caps,unlockLevel:tier===0?1:tier===1?3:5,buyPrice:group==='GK'?10000+tier*24000+i*800:8000+tier*25000+(i%6)*1700,style:group==='FWD'?(i%2===0?'Không chiến mạnh':'Di chuyển và dứt điểm'):group==='GK'?(i%2?'Bắt bóng chắc':'Phản xạ nhanh'):group==='DEF'?(i%2?'Kèm người':'Chuyền từ tuyến dưới'):(i%2?'Kiến tạo':'Cân bằng công thủ') };
}));
export const LEGACY_BY_ID = Object.fromEntries(LEGACY_TEMPLATES.map(p=>[p.templateId,p]));
export const LEGACY_STARTERS = ['gk-1','gk-2','def-1','def-2','def-3','def-4','def-5','mid-1','mid-2','mid-3','mid-4','mid-5','fwd-1','fwd-2','fwd-3','fwd-4'];
export function instance(templateId:string,playerId:string): Player { const p=LEGACY_BY_ID[templateId]; if(!p) throw new Error('Mẫu cầu thủ không tồn tại'); return { playerId,templateId,attrs:{...p.baseAttrs},stamina:100,trainingPoints:0 }; }
