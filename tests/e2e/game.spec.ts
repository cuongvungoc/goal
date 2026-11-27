import { test,expect,type Page } from '@playwright/test';
const consoleErrors=new WeakMap<Page,string[]>();
test.beforeEach(({page})=>{const errors:string[]=[];consoleErrors.set(page,errors);page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text());});page.on('pageerror',e=>errors.push(e.message));});
test.afterEach(({page})=>expect(consoleErrors.get(page)).toEqual([]));
async function create(page:Page){await page.goto('/');await page.getByLabel('Tên câu lạc bộ').fill('Hừng Đông FC');await page.getByRole('button',{name:'Thành lập CLB'}).click();await expect(page.getByRole('heading',{name:'Chào mừng trở lại, HLV.'})).toBeVisible();}
async function nav(page:Page,name:string){await page.getByRole('navigation').getByRole('button',{name,exact:true}).click();}
async function snapshot(page:Page){return page.evaluate(async()=>{const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('cau-truong-v1',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});const row=await new Promise<{envelope:{payload:any}}>(resolve=>{const r=db.transaction('saves').objectStore('saves').get('slot-1');r.onsuccess=()=>resolve(r.result);});db.close();return row.envelope.payload;});}
test('vòng quản lý, trận dang dở, giờ nghỉ, quyết toán và xuất nhập',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await create(page);
 await nav(page,'Đội hình');await page.getByRole('button',{name:'So sánh hai tiền đạo'}).click();await expect(page.getByRole('dialog')).toContainText('So sánh với');await page.getByRole('button',{name:'Đóng ✕'}).click();
 const radio=page.getByRole('radio').nth(12);await radio.focus();await page.keyboard.press('Space');await page.getByRole('button',{name:/Gán vị trí 10 ST/}).focus();await page.keyboard.press('Enter');await expect(page.getByRole('alert')).toHaveCount(0);
 await nav(page,'Huấn luyện');await page.getByRole('button',{name:'Lượt hướng dẫn miễn phí'}).click();await expect(page.getByRole('button',{name:'Lượt hướng dẫn miễn phí'})).toHaveCount(0);await expect(page.getByTestId('money')).toHaveText('40.000');
 await nav(page,'Tuyển dụng');await page.getByRole('button',{name:'Tuyển cầu thủ',exact:true}).first().click();await expect(page.getByRole('button',{name:'Đã tuyển'})).toHaveCount(1);
 await nav(page,'Chiến dịch');await page.getByRole('button',{name:'Thi đấu →',exact:true}).first().click();await expect(page.getByRole('heading',{name:'Ngày thi đấu'})).toBeVisible();await page.getByRole('button',{name:'Bật âm thanh',exact:true}).click();await expect(page.getByRole('button',{name:'Tắt âm thanh',exact:true})).toHaveAttribute('aria-pressed','true');await page.getByRole('button',{name:'Tắt âm thanh',exact:true}).click();await page.getByRole('button',{name:'Tạm dừng'}).click();const initial=await snapshot(page);await page.reload();await nav(page,'Trận đấu');await page.getByRole('button',{name:'Bỏ qua đến giờ nghỉ'}).click();await expect(page.getByRole('heading',{name:'Phòng thay đồ'})).toBeVisible();const half=await snapshot(page);expect(half.match.tick).toBe(45);expect(half.match.seed).toBe(initial.match.seed);
 await page.reload();await nav(page,'Trận đấu');await expect(page.getByRole('heading',{name:'Phòng thay đồ'})).toBeVisible();await page.getByRole('button',{name:'4×',exact:true}).click();await page.getByLabel('Giảm chuyển động').check();await page.getByRole('button',{name:'Xác nhận & bắt đầu hiệp 2'}).click();await page.getByRole('button',{name:'Bỏ qua đến kết thúc'}).click();await expect(page.getByRole('heading',{name:'Sau trận đấu'})).toBeVisible();await page.getByRole('button',{name:'Quyết toán & lưu kết quả'}).click();await expect(page.getByRole('heading',{name:'Đã quyết toán'})).toBeVisible();const settled=await snapshot(page);expect(settled.rewardedMatchCount).toBe(1);expect(settled.settlements).toHaveLength(1);await page.reload();expect((await snapshot(page)).money).toBe(settled.money);
 await nav(page,'Quản lý bản lưu');const download=page.waitForEvent('download');await page.getByRole('button',{name:'Xuất JSON ô đang chọn'}).click();const file=await download;const path=await file.path();expect(path).toBeTruthy();await page.getByLabel('Ô lưu',{exact:true}).selectOption('slot-2');await page.getByLabel('Nhập tệp JSON').setInputFiles(path!);await expect(page.getByRole('dialog',{name:'Xem trước bản nhập'})).toBeVisible();await page.getByRole('button',{name:'Xác nhận nhập vào slot-2'}).click();await expect(page.getByRole('status')).toHaveText('Nhập bản lưu thành công.');await expect(page.getByTestId('money')).toHaveText(settled.money.toLocaleString('vi-VN'));
 await page.reload();await expect(page.getByLabel('Ô lưu',{exact:true})).toHaveValue('slot-2');await nav(page,'Quản lý bản lưu');await page.screenshot({path:'docs/reports/browser-saves.png',fullPage:true});expect(errors).toEqual([]);
});
test('giao hữu/nghỉ không tạo tài nguyên và bố cục desktop/mobile',async({page})=>{
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message));await create(page);const before=await snapshot(page);await page.screenshot({path:'docs/reports/browser-dashboard.png',fullPage:true});await page.getByRole('button',{name:'Giao hữu thử nghiệm →',exact:true}).click();await page.getByRole('button',{name:'Bỏ qua đến giờ nghỉ'}).click();await page.getByRole('button',{name:'Xác nhận & bắt đầu hiệp 2'}).click();await page.getByRole('button',{name:'Bỏ qua đến kết thúc'}).click();await page.getByRole('button',{name:'Về CLB'}).click();const after=await snapshot(page);for(const key of ['money','managerXP','worldDay','trainingLeft','rewardedMatchCount'])expect(after[key]).toEqual(before[key]);await page.getByRole('button',{name:/Nghỉ một ngày/}).click();const rested=await snapshot(page);expect(rested.worldDay).toBe(before.worldDay+1);expect(rested.money).toBe(before.money);expect(rested.trainingLeft).toBe(before.trainingLeft);
 await page.setViewportSize({width:390,height:844});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);await page.screenshot({path:'docs/reports/browser-mobile.png',fullPage:true});expect(errors).toEqual([]);
});
test('hai tab chỉ một chủ, chuyển quyền, reload không mất quyền',async({page,context})=>{
 await create(page);const tab=await context.newPage();await tab.goto('/');await expect(tab.getByText('Tab này chỉ đọc. Tab khác giữ quyền ghi.')).toBeVisible();await tab.getByRole('button',{name:'Chuyển quyền ghi sang tab này',exact:true}).click();await expect(page.getByText('Tab này chỉ đọc. Tab khác giữ quyền ghi.')).toBeVisible();await tab.reload();await expect(tab.getByText('Tab này chỉ đọc. Tab khác giữ quyền ghi.')).toHaveCount(0);await tab.getByRole('button',{name:/Nghỉ một ngày/}).click();expect((await snapshot(tab)).worldDay).toBe(2);await tab.close();
});

test('reload fulltime tự quyết toán đúng một lần và JSON hỏng không đè save',async({page})=>{
 await create(page);await nav(page,'Chiến dịch');await page.getByRole('button',{name:'Thi đấu →',exact:true}).first().click();await page.getByRole('button',{name:'2×',exact:true}).click();await page.getByRole('button',{name:'Bỏ qua đến giờ nghỉ'}).click();await page.getByRole('button',{name:'Xác nhận & bắt đầu hiệp 2'}).click();await page.getByRole('button',{name:'Bỏ qua đến kết thúc'}).click();await page.screenshot({path:'docs/reports/browser-match.png',fullPage:true});const completed=await snapshot(page);expect(completed.match.state).toBe('COMPLETED');await page.reload();await nav(page,'Trận đấu');await expect(page.getByRole('heading',{name:'Đã quyết toán'})).toBeVisible();const after=await snapshot(page);expect(after.match.events).toEqual(completed.match.events);expect(after.match.score).toEqual(completed.match.score);expect(after.settlements).toHaveLength(1);await page.reload();expect((await snapshot(page)).money).toBe(after.money);
 await nav(page,'Quản lý bản lưu');await page.getByLabel('Nhập tệp JSON').setInputFiles({name:'broken.json',mimeType:'application/json',buffer:Buffer.from('{"schemaVersion":1,"checksum":"broken","payload":{}}')});await expect(page.getByRole('alert')).toContainText('Checksum');expect((await snapshot(page)).money).toBe(after.money);
});

test('chơi trọn 14 vòng trên browser rồi bắt đầu mùa mới',async({page})=>{
 test.setTimeout(90000);await create(page);
 for(let round=1;round<=14;round++){
  await nav(page,'Giải quốc nội');await page.getByRole('button',{name:`Thi đấu vòng ${round} →`,exact:true}).click();await page.getByRole('button',{name:'Bỏ qua đến giờ nghỉ'}).click();await page.getByRole('button',{name:'Xác nhận & bắt đầu hiệp 2'}).click();await page.getByRole('button',{name:'Bỏ qua đến kết thúc'}).click();await page.getByRole('button',{name:'Quyết toán & lưu kết quả'}).click();await page.getByRole('button',{name:'Về CLB →',exact:true}).click();if(round<14)await page.getByRole('button',{name:/Nghỉ một ngày/}).click();
 }
 const ended=await snapshot(page);expect(ended.season.round).toBe(14);expect(ended.season.fixtures.filter((f:{score?:number[]})=>f.score)).toHaveLength(56);expect(ended.settlements).toHaveLength(14);expect(ended.seasonHistory).toHaveLength(1);
 await nav(page,'Giải quốc nội');await page.screenshot({path:'docs/reports/browser-league.png',fullPage:true});await page.getByRole('button',{name:'Bắt đầu mùa mới',exact:true}).click();const next=await snapshot(page);expect(next.season.round).toBe(0);expect(next.money).toBe(ended.money);expect(next.seasonHistory).toHaveLength(1);
});

test('OVR đội hình, hiệu dụng, danh mục 500 và so sánh tuyển dụng',async({page})=>{
 await create(page);await nav(page,'Đội hình');
 await expect(page.getByRole('columnheader',{name:'OVR',exact:true})).toBeVisible();
 await expect(page.getByRole('columnheader',{name:'Hiệu dụng',exact:true})).toBeVisible();
 await page.getByLabel('Sắp xếp đội hình',{exact:true}).selectOption('ovr');
 const ratings=await page.locator('tbody tr td:nth-child(4)').allTextContents();
 expect(ratings.map(Number)).toEqual(ratings.map(Number).sort((a,b)=>b-a));
 await page.getByRole('button',{name:'Chi tiết',exact:true}).first().click();
 await expect(page.getByRole('dialog')).toContainText('OVR hiệu dụng');
 await expect(page.getByRole('dialog')).toContainText('Chỉ số do game thiết kế');
 await page.keyboard.press('Escape');
 await page.screenshot({path:'docs/reports/browser-squad-ovr.png',fullPage:true});
 await nav(page,'Tuyển dụng');await page.getByLabel('Sắp xếp tuyển dụng').selectOption('ovr');
 const market=page.locator('.recruit-card .ovr-badge'),values=(await market.allTextContents()).map(t=>Number(t.replace('OVR ','')));
 expect(values).toHaveLength(6);expect(values).toEqual([...values].sort((a,b)=>b-a));
 await page.getByText('Tra cứu danh mục 500 cầu thủ',{exact:true}).click();
 await expect(page.locator('.catalog [role="status"]')).toContainText('500 / 500 cầu thủ');
 await page.getByLabel('Tìm trong danh mục').fill('Haaland');
 await expect(page.locator('.catalog tbody tr')).toHaveCount(1);
 await expect(page.locator('.catalog')).toContainText('Erling Haaland');
 await expect(page.locator('.catalog')).toContainText('Cấp 8 · Chưa mở');
 await page.getByRole('button',{name:'Hồ sơ Erling Haaland',exact:true}).click();
 await expect(page.getByRole('dialog')).toContainText('So sánh với');
 await expect(page.getByRole('dialog')).toContainText('CLB trên nguồn: Manchester City');
 await page.keyboard.press('Escape');await page.getByLabel('Tìm trong danh mục').fill('vinicius');
 await expect(page.locator('.catalog tbody tr')).toHaveCount(1);
 await expect(page.locator('.catalog')).toContainText('Vinícius Júnior');
 for(const [query,name] of [['odegaard','Martin Ødegaard'],['ugurcan cakir','Uğurcan Çakır'],['ngolo',"N'Golo Kanté"]]){await page.getByLabel('Tìm trong danh mục').fill(query);await expect(page.locator('.catalog tbody tr')).toHaveCount(1);await expect(page.locator('.catalog')).toContainText(name);}
 await page.getByLabel('Tìm trong danh mục').fill('');await page.getByLabel('Nhóm danh mục').selectOption('GK');
 await expect(page.locator('.catalog [role="status"]')).toContainText('60 / 500 cầu thủ');
 await page.getByRole('button',{name:'Trang sau',exact:true}).click();
 await expect(page.locator('.catalog [role="status"]')).toContainText('Trang 2/3');
 await page.screenshot({path:'docs/reports/browser-catalog-ovr.png',fullPage:true});
 await page.setViewportSize({width:390,height:844});
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
