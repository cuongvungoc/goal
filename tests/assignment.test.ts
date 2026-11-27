import { it,expect } from 'vitest';
import { minimumAssignment } from '../src/domain/assignment';
it('gán tối ưu vượt lựa chọn tham lam và đúng với vét cạn ma trận chữ nhật',()=>{
 expect(minimumAssignment([[-100,-99],[-98,0]])).toEqual([1,0]);
 for(let k=0;k<20;k++){const costs=Array.from({length:3},(_,i)=>Array.from({length:5},(_,j)=>-((k*17+i*11+j*7+i*j*13)%53)));let best=Infinity;
 for(let a=0;a<5;a++)for(let b=0;b<5;b++)for(let c=0;c<5;c++)if(new Set([a,b,c]).size===3)best=Math.min(best,costs[0][a]+costs[1][b]+costs[2][c]);
 const result=minimumAssignment(costs);expect(result.reduce((s,j,i)=>s+costs[i][j],0)).toBe(best);expect(minimumAssignment(costs)).toEqual(result);}
});
