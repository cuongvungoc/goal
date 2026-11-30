import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
const legacy = JSON.parse(
  readFileSync(
    new URL("../fixtures/legacy-save.json", import.meta.url),
    "utf8",
  ),
) as typeof import("../fixtures/legacy-save.json");
const consoleErrors = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const errors: string[] = [];
  consoleErrors.set(page, errors);
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
});
test.afterEach(({ page }) => expect(consoleErrors.get(page)).toEqual([]));
async function capture(
  page: Page,
  options: { path: string; fullPage?: boolean },
) {
  if (options.fullPage)
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      (document.activeElement as HTMLElement | null)?.blur();
    });
  await page.screenshot({ ...options, animations: "disabled" });
}
async function create(page: Page) {
  await page.goto("/");
  await page.getByLabel("Tên câu lạc bộ").fill("Hừng Đông FC");
  await page.getByRole("button", { name: "Thành lập CLB" }).click();
  await expect(
    page.getByRole("heading", { name: "Chào mừng trở lại, HLV." }),
  ).toBeVisible();
}
async function nav(page: Page, name: string) {
  if (name === "Quản lý bản lưu") {
    await page.locator(".save-status").click();
    return;
  }
  const groups: Record<string, string> = {
    "Tổng quan CLB": "CLB",
    "Đội hình": "Đội bóng",
    "Huấn luyện": "Đội bóng",
    "Tuyển dụng": "Tuyển dụng",
    "Chiến dịch": "Thi đấu",
    "Giải quốc nội": "Thi đấu",
    "Trận đấu": "Thi đấu",
  };
  await page
    .getByRole("navigation", { name: "Điều hướng chính", exact: true })
    .getByRole("button", { name: groups[name], exact: true })
    .click();
  if (
    [
      "Đội hình",
      "Huấn luyện",
      "Chiến dịch",
      "Giải quốc nội",
      "Trận đấu",
    ].includes(name)
  )
    await page
      .locator(".page-tabs")
      .getByRole("button", { name, exact: true })
      .click();
}
async function kickoff(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Chuẩn bị trận đấu", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Vào trận", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Ngày thi đấu", exact: true }),
  ).toBeVisible();
}
async function options(page: Page) {
  const details = page.locator(".match-options");
  if (!(await details.evaluate((el) => el.hasAttribute("open"))))
    await details.locator("summary").click();
}

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("cau-truong-v1", 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const row = await new Promise<{ envelope: { payload: any } }>((resolve) => {
      const r = db.transaction("saves").objectStore("saves").get("slot-1");
      r.onsuccess = () => resolve(r.result);
    });
    db.close();
    return row.envelope.payload;
  });
}
test("vòng quản lý, trận dang dở, giờ nghỉ, quyết toán và xuất nhập", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await create(page);
  await nav(page, "Đội hình");
  await page.getByRole("button", { name: "So sánh hai tiền đạo" }).click();
  await expect(page.getByRole("dialog")).toContainText("So sánh với");
  await page.getByRole("button", { name: "Đóng hồ sơ" }).click();
  const radio = page.getByRole("radio").nth(12);
  await radio.focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: /Gán vị trí 10 ST/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await nav(page, "Huấn luyện");
  await page.getByRole("button", { name: "Lượt hướng dẫn miễn phí" }).click();
  await expect(
    page.getByRole("button", { name: "Lượt hướng dẫn miễn phí" }),
  ).toHaveCount(0);
  await expect(page.getByTestId("money")).toHaveText("40.000");
  await nav(page, "Tuyển dụng");
  await page
    .getByRole("button", { name: "Tuyển cầu thủ", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Xác nhận tuyển", exact: true })
    .click();
  await expect(page.getByRole("button", { name: "Đã tuyển" })).toHaveCount(1);
  await nav(page, "Chiến dịch");
  await page
    .getByRole("button", { name: "Thi đấu →", exact: true })
    .first()
    .click();
  await kickoff(page);
  await options(page);
  await expect(
    page.getByRole("heading", { name: "Ngày thi đấu" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Bật âm thanh", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Tắt âm thanh", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Tắt âm thanh", exact: true }).click();
  await page
    .getByRole("button", { name: "Bắt đầu diễn biến", exact: true })
    .click();
  await page.getByRole("button", { name: "Tạm dừng" }).click();
  const initial = await snapshot(page);
  await page.reload();
  await nav(page, "Trận đấu");
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await expect(
    page.getByRole("heading", { name: "Phòng thay đồ" }),
  ).toBeVisible();
  const half = await snapshot(page);
  expect(half.match.tick).toBe(45);
  expect(half.match.seed).toBe(initial.match.seed);
  await page.reload();
  await nav(page, "Trận đấu");
  await expect(
    page.getByRole("heading", { name: "Phòng thay đồ" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "4×", exact: true }).click();
  await options(page);
  await page.getByLabel("Giảm chuyển động").check();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await expect(
    page.getByRole("heading", { name: "Sau trận đấu" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Nhận thưởng & tiếp tục" }).click();
  await expect(
    page.getByRole("heading", { name: "Đã nhận thưởng & lưu" }),
  ).toBeVisible();
  const settled = await snapshot(page);
  expect(settled.rewardedMatchCount).toBe(1);
  expect(settled.settlements).toHaveLength(1);
  await page.reload();
  expect((await snapshot(page)).money).toBe(settled.money);
  await nav(page, "Quản lý bản lưu");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất JSON ô đang chọn" }).click();
  const file = await download;
  const path = await file.path();
  expect(path).toBeTruthy();
  await page.getByLabel("Ô lưu", { exact: true }).selectOption("slot-2");
  await page.getByLabel("Nhập tệp JSON").setInputFiles(path!);
  await expect(
    page.getByRole("dialog", { name: "Xem trước bản nhập" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận nhập vào slot-2" }).click();
  await expect(page.getByRole("status")).toHaveText("Nhập bản lưu thành công.");
  await expect(page.getByTestId("money")).toHaveText(
    settled.money.toLocaleString("vi-VN"),
  );
  await page.reload();
  await expect(page.getByLabel("Ô lưu", { exact: true })).toHaveValue("slot-2");
  await nav(page, "Quản lý bản lưu");
  await capture(page, {
    path: "docs/reports/browser-saves.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("giao hữu/nghỉ không tạo tài nguyên và bố cục desktop/mobile", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await create(page);
  const before = await snapshot(page);
  await capture(page, {
    path: "docs/reports/browser-dashboard.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Giao hữu thử nghiệm", exact: true })
    .click();
  await kickoff(page);
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await page.getByRole("button", { name: "Về CLB" }).click();
  const after = await snapshot(page);
  for (const key of [
    "money",
    "managerXP",
    "worldDay",
    "trainingLeft",
    "rewardedMatchCount",
  ])
    expect(after[key]).toEqual(before[key]);
  await page.getByRole("button", { name: /Nghỉ một ngày/ }).click();
  const rested = await snapshot(page);
  expect(rested.worldDay).toBe(before.worldDay + 1);
  expect(rested.money).toBe(before.money);
  expect(rested.trainingLeft).toBe(before.trainingLeft);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await capture(page, {
    path: "docs/reports/browser-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
test("hai tab chỉ một chủ, chuyển quyền, reload không mất quyền", async ({
  page,
  context,
}) => {
  await create(page);
  const tab = await context.newPage();
  await tab.goto("/");
  await expect(
    tab.getByText("Tab này chỉ đọc. Tab khác giữ quyền ghi."),
  ).toBeVisible();
  await tab
    .getByRole("button", { name: "Chuyển quyền ghi sang tab này", exact: true })
    .click();
  await expect(
    page.getByText("Tab này chỉ đọc. Tab khác giữ quyền ghi."),
  ).toBeVisible();
  await tab.reload();
  await expect(
    tab.getByText("Tab này chỉ đọc. Tab khác giữ quyền ghi."),
  ).toHaveCount(0);
  await tab.getByRole("button", { name: /Nghỉ một ngày/ }).click();
  expect((await snapshot(tab)).worldDay).toBe(2);
  await tab.close();
});

test("reload fulltime tự quyết toán đúng một lần và JSON hỏng không đè save", async ({
  page,
}) => {
  await create(page);
  await nav(page, "Chiến dịch");
  await page
    .getByRole("button", { name: "Thi đấu →", exact: true })
    .first()
    .click();
  await kickoff(page);
  await page.getByRole("button", { name: "2×", exact: true }).click();
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await capture(page, {
    path: "docs/reports/browser-match.png",
    fullPage: true,
  });
  const completed = await snapshot(page);
  expect(completed.match.state).toBe("COMPLETED");
  await page.reload();
  await nav(page, "Trận đấu");
  await expect(
    page.getByRole("heading", { name: "Đã nhận thưởng & lưu" }),
  ).toBeVisible();
  const after = await snapshot(page);
  expect(after.match.events).toEqual(completed.match.events);
  expect(after.match.score).toEqual(completed.match.score);
  expect(after.settlements).toHaveLength(1);
  await page.reload();
  expect((await snapshot(page)).money).toBe(after.money);
  await nav(page, "Quản lý bản lưu");
  await page.getByLabel("Nhập tệp JSON").setInputFiles({
    name: "broken.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"schemaVersion":1,"checksum":"broken","payload":{}}'),
  });
  await expect(page.getByRole("alert")).toContainText("Checksum");
  expect((await snapshot(page)).money).toBe(after.money);
});

test("chơi trọn 14 vòng trên browser rồi bắt đầu mùa mới", async ({ page }) => {
  test.setTimeout(90000);
  await create(page);
  for (let round = 1; round <= 14; round++) {
    await nav(page, "Giải quốc nội");
    await page
      .getByRole("button", { name: `Thi đấu vòng ${round} →`, exact: true })
      .click();
    await kickoff(page);
    await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
    await page
      .getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" })
      .click();
    await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
    await page.getByRole("button", { name: "Nhận thưởng & tiếp tục" }).click();
    await page.getByRole("button", { name: "Về CLB", exact: true }).click();
    if (round < 14)
      await page.getByRole("button", { name: /Nghỉ một ngày/ }).click();
  }
  const ended = await snapshot(page);
  expect(ended.season.round).toBe(14);
  expect(
    ended.season.fixtures.filter((f: { score?: number[] }) => f.score),
  ).toHaveLength(56);
  expect(ended.settlements).toHaveLength(14);
  expect(ended.seasonHistory).toHaveLength(1);
  await nav(page, "Giải quốc nội");
  await capture(page, {
    path: "docs/reports/browser-league.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Bắt đầu mùa mới", exact: true })
    .click();
  const next = await snapshot(page);
  expect(next.season.round).toBe(0);
  expect(next.money).toBe(ended.money);
  expect(next.seasonHistory).toHaveLength(1);
});

test("OVR đội hình, hiệu dụng, danh mục 500 và so sánh tuyển dụng", async ({
  page,
}) => {
  await create(page);
  await nav(page, "Đội hình");
  await expect(
    page.getByRole("columnheader", { name: "OVR", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".player-ratings")).toContainText("Hiệu dụng");
  await page
    .getByLabel("Sắp xếp đội hình", { exact: true })
    .selectOption("ovr");
  const ratings = await page
    .locator(".roster-table tbody tr td:nth-child(2)")
    .allTextContents();
  expect(ratings.map(Number)).toEqual(
    ratings.map(Number).sort((a, b) => b - a),
  );
  await page
    .getByRole("button", { name: "Chi tiết 12 thuộc tính", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("OVR hiệu dụng");
  await expect(page.getByRole("dialog")).toContainText(
    "Chỉ số do game thiết kế",
  );
  await page.keyboard.press("Escape");
  await capture(page, {
    path: "docs/reports/browser-squad-ovr.png",
    fullPage: true,
  });
  await nav(page, "Tuyển dụng");
  await page.getByLabel("Sắp xếp tuyển dụng").selectOption("ovr");
  const market = page.locator(".recruit-card .ovr-badge"),
    values = (await market.allTextContents()).map((t) =>
      Number(t.replace("OVR ", "")),
    );
  expect(values).toHaveLength(6);
  expect(values).toEqual([...values].sort((a, b) => b - a));
  await page
    .getByRole("button", { name: "Danh mục 500 cầu thủ", exact: true })
    .click();
  await expect(page.locator('.catalog [role="status"]')).toContainText(
    "500 / 500 cầu thủ",
  );
  await page.getByLabel("Tìm trong danh mục").fill("Haaland");
  await expect(page.locator(".catalog tbody tr")).toHaveCount(1);
  await expect(page.locator(".catalog")).toContainText("Erling Haaland");
  await expect(page.locator(".catalog")).toContainText("Cấp 8 · Chưa mở");
  await page
    .getByRole("button", { name: "Hồ sơ Erling Haaland", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText("So sánh với");
  await expect(page.getByRole("dialog")).toContainText(
    "CLB trên nguồn: Manchester City",
  );
  await page.keyboard.press("Escape");
  await page.getByLabel("Tìm trong danh mục").fill("vinicius");
  await expect(page.locator(".catalog tbody tr")).toHaveCount(1);
  await expect(page.locator(".catalog")).toContainText("Vinícius Júnior");
  for (const [query, name] of [
    ["odegaard", "Martin Ødegaard"],
    ["ugurcan cakir", "Uğurcan Çakır"],
    ["ngolo", "N'Golo Kanté"],
  ]) {
    await page.getByLabel("Tìm trong danh mục").fill(query);
    await expect(page.locator(".catalog tbody tr")).toHaveCount(1);
    await expect(page.locator(".catalog")).toContainText(name);
  }
  await page.getByLabel("Tìm trong danh mục").fill("");
  await page.getByLabel("Nhóm danh mục").selectOption("GK");
  await expect(page.locator('.catalog [role="status"]')).toContainText(
    "60 / 500 cầu thủ",
  );
  await page.getByRole("button", { name: "Trang sau", exact: true }).click();
  await expect(page.locator('.catalog [role="status"]')).toContainText(
    "Trang 2/3",
  );
  await capture(page, {
    path: "docs/reports/browser-catalog-ovr.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

async function exportedEnvelope(page: Page) {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open("cau-truong-v1", 1);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const text = await new Promise<string>((resolve) => {
      const r = db.transaction("saves").objectStore("saves").get("slot-1");
      r.onsuccess = () => resolve(JSON.stringify(r.result.envelope));
    });
    db.close();
    return text;
  });
}

test("chuẩn bị không ghi career, trận chờ người chơi, đổi tốc độ vẫn cùng kết quả", async ({
  page,
}) => {
  await create(page);
  const before = await snapshot(page);
  await page
    .getByRole("button", { name: "Chuẩn bị trận đấu", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Chuẩn bị trận đấu", exact: true }),
  ).toBeVisible();
  await page.waitForTimeout(900);
  expect(await snapshot(page)).toEqual(before);
  await capture(page, {
    path: "docs/reports/browser-preflight.png",
    fullPage: true,
  });
  await kickoff(page);
  await page.waitForTimeout(900);
  expect((await snapshot(page)).match.tick).toBe(0);
  const initial = await exportedEnvelope(page);
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await expect(
    page.getByRole("heading", { name: "Sau trận đấu", exact: true }),
  ).toBeVisible();
  const first = (await snapshot(page)).match;
  await nav(page, "Quản lý bản lưu");
  await page.getByLabel("Ô lưu", { exact: true }).selectOption("slot-2");
  await page.getByLabel("Nhập tệp JSON").setInputFiles({
    name: "started.json",
    mimeType: "application/json",
    buffer: Buffer.from(initial),
  });
  await page.getByRole("button", { name: "Xác nhận nhập vào slot-2" }).click();
  await nav(page, "Trận đấu");
  await page.getByRole("button", { name: "4×", exact: true }).click();
  await page
    .getByRole("button", { name: "Bắt đầu diễn biến", exact: true })
    .click();
  // Read the selected slot here (the general snapshot helper intentionally reads slot-1).
  await expect
    .poll(() => page.locator(".match-clock").innerText())
    .not.toContain("0′");
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await expect(
    page.getByRole("heading", { name: "Sau trận đấu", exact: true }),
  ).toBeVisible();
  const second = await page.evaluate(async () => {
    const r = indexedDB.open("cau-truong-v1", 1);
    const db = await new Promise<IDBDatabase>(
      (resolve) => (r.onsuccess = () => resolve(r.result)),
    );
    const result = await new Promise<unknown>((resolve) => {
      const q = db.transaction("saves").objectStore("saves").get("slot-2");
      q.onsuccess = () => resolve(q.result.envelope.payload.match);
    });
    db.close();
    return result;
  });
  expect(second).toEqual(first);
});

test("đội hình xem trước, gán bằng kéo thả và bàn phím, dự bị cùng khung desktop", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await create(page);
  await nav(page, "Đội hình");
  const bench = await page.locator(".bench-strip").boundingBox();
  expect(bench).toBeTruthy();
  expect(bench!.y + bench!.height).toBeLessThanOrEqual(900);
  const before = await snapshot(page);
  await page.getByLabel("Sơ đồ", { exact: true }).selectOption("5-4-1");
  await expect(
    page.getByText("Đang xem trước đội hình", { exact: true }),
  ).toBeVisible();
  expect((await snapshot(page)).team).toEqual(before.team);
  await page
    .getByRole("button", { name: "Hủy xem trước", exact: true })
    .click();
  expect((await snapshot(page)).team).toEqual(before.team);
  await page.getByLabel("Sơ đồ", { exact: true }).selectOption("4-3-3");
  await page
    .getByRole("button", { name: "Áp dụng đội hình", exact: true })
    .click();
  await expect
    .poll(async () => (await snapshot(page)).team.formation)
    .toBe("4-3-3");
  const c = await snapshot(page),
    candidate = c.team.roster.find(
      (p: { playerId: string }, i: number) =>
        i > 1 && c.team.bench.includes(p.playerId),
    ),
    idx = c.team.roster.findIndex(
      (p: { playerId: string }) => p.playerId === candidate.playerId,
    );
  await page
    .locator(".roster-table tbody tr")
    .nth(idx)
    .dragTo(page.getByRole("button", { name: /Gán vị trí 10 ST:/ }));
  await expect
    .poll(async () => (await snapshot(page)).team.lineup[9])
    .toBe(candidate.playerId);
  const radios = page.getByRole("radio");
  await radios.nth(0).focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: /Gán vị trí 10 ST:/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("alert")).toContainText("Thủ môn");
  expect((await snapshot(page)).team.lineup[9]).toBe(candidate.playerId);
  await page.getByRole("button", { name: "Đóng", exact: true }).click();
  await page
    .getByRole("button", { name: "Chi tiết 12 thuộc tính", exact: true })
    .click();
  const dialog = page.getByRole("dialog", { name: "Hồ sơ cầu thủ" });
  await expect(dialog).toBeVisible();
  await page.getByLabel("Chọn cầu thủ so sánh").selectOption({ index: 1 });
  await expect(dialog).toContainText("Chênh OVR");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("mobile, giảm chuyển động, bộ lọc tra cứu và sổ tay mở lại", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await create(page);
  await expect(
    page
      .getByRole("navigation", { name: "Điều hướng chính", exact: true })
      .getByRole("button"),
  ).toHaveCount(4);
  for (const destination of [
    "Đội hình",
    "Huấn luyện",
    "Tuyển dụng",
    "Chiến dịch",
    "Giải quốc nội",
    "Quản lý bản lưu",
  ]) {
    await nav(page, destination);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await nav(page, "Tuyển dụng");
  await page
    .getByRole("button", { name: "Danh mục 500 cầu thủ", exact: true })
    .click();
  await page.getByLabel("Tìm trong danh mục").fill("Haaland");
  await page
    .getByRole("button", { name: "Hồ sơ Erling Haaland", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Tìm trong danh mục")).toHaveValue("Haaland");
  await nav(page, "Huấn luyện");
  await nav(page, "Tuyển dụng");
  await page
    .getByRole("button", { name: "Danh mục 500 cầu thủ", exact: true })
    .click();
  await expect(page.getByLabel("Tìm trong danh mục")).toHaveValue("Haaland");
  await nav(page, "Tổng quan CLB");
  await page
    .getByRole("button", { name: "Bỏ qua hướng dẫn", exact: true })
    .click();
  const progress = (await snapshot(page)).tutorial;
  await expect(page.getByRole("region", { name: "Hướng dẫn HLV" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Mở sổ tay HLV" }).click();
  await expect(
    page.getByRole("region", { name: "Hướng dẫn HLV" }),
  ).toBeVisible();
  expect((await snapshot(page)).tutorial).toEqual(progress);
  await nav(page, "Tổng quan CLB");
  await page
    .getByRole("button", { name: "Chuẩn bị trận đấu", exact: true })
    .click();
  await kickoff(page);
  await options(page);
  await expect(page.getByLabel("Giảm chuyển động")).toBeChecked();
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  const resume = page.getByRole("button", {
    name: "Xác nhận & bắt đầu hiệp 2",
  });
  await expect(resume).toBeVisible();
  const box = await resume.boundingBox();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThan(844 - 70);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await capture(page, {
    path: "docs/reports/browser-mobile-halftime.png",
    fullPage: false,
  });
});

test("xác nhận mua, hủy an toàn, khôi phục trước trận và nhập save cũ", async ({
  page,
}) => {
  await create(page);
  await nav(page, "Tuyển dụng");
  const buy = page
    .getByRole("button", { name: "Tuyển cầu thủ", exact: true })
    .first();
  await buy.click();
  const before = await snapshot(page);
  const confirm = page.getByRole("dialog", { name: "Xác nhận giao dịch" });
  await expect(confirm).toBeVisible();
  await page.keyboard.press("Shift+Tab");
  await expect(
    confirm.getByRole("button", { name: "Xác nhận tuyển", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    confirm.getByRole("button", { name: "Hủy", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(confirm).toHaveCount(0);
  expect(await snapshot(page)).toEqual(before);
  await buy.click();
  await page
    .getByRole("button", { name: "Xác nhận tuyển", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Đã tuyển", exact: true }),
  ).toHaveCount(1);
  const purchased = await snapshot(page);
  expect(purchased.team.roster).toHaveLength(17);
  expect(purchased.money).toBeLessThan(before.money);
  await nav(page, "Chiến dịch");
  const checkpoint = await snapshot(page);
  await page
    .getByRole("button", { name: "Thi đấu →", exact: true })
    .first()
    .click();
  await kickoff(page);
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await page.getByRole("button", { name: "Nhận thưởng & tiếp tục" }).click();
  await expect(
    page.getByRole("heading", { name: "Đã nhận thưởng & lưu" }),
  ).toBeVisible();
  const finished = await snapshot(page);
  await nav(page, "Quản lý bản lưu");
  await page
    .getByRole("button", {
      name: "Khôi phục checkpoint trước trận",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Xác nhận khôi phục" }),
  ).toBeVisible();
  expect(await snapshot(page)).toEqual(finished);
  await page.getByRole("button", { name: "Hủy", exact: true }).click();
  expect(await snapshot(page)).toEqual(finished);
  await page
    .getByRole("button", {
      name: "Khôi phục checkpoint trước trận",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Xác nhận khôi phục", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText("Đã khôi phục");
  expect(await snapshot(page)).toEqual(checkpoint);
  await page.getByLabel("Nhập tệp JSON").setInputFiles({
    name: "legacy.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(legacy.started)),
  });
  await page.getByRole("button", { name: "Xác nhận nhập vào slot-1" }).click();
  await nav(page, "Trận đấu");
  await expect(
    page.getByRole("heading", { name: "Ngày thi đấu" }),
  ).toBeVisible();
  expect((await snapshot(page)).match.seed).toBe(
    legacy.started.payload.match.seed,
  );
  expect((await snapshot(page)).match.tick).toBe(0);
  await nav(page, "Đội hình");
  await expect(
    page.getByText("Đội hình từ bản lưu cũ được giữ", { exact: false }),
  ).toBeVisible();
  await expect(page.locator(".roster-table")).toContainText("An Khang");
});

test("tương phản các thành phần chính và bố cục tablet/desktop", async ({
  page,
}) => {
  await create(page);
  const ratios = await page.evaluate(() => {
    const channel = (value: number) => {
      value /= 255;
      return value <= 0.04045
        ? value / 12.92
        : ((value + 0.055) / 1.055) ** 2.4;
    };
    const luminance = (color: string) => {
      const values = color
        .match(/[\d.]+/g)!
        .slice(0, 3)
        .map(Number)
        .map(channel);
      return values[0] * 0.2126 + values[1] * 0.7152 + values[2] * 0.0722;
    };
    const ratio = (a: string, b: string) => {
      const x = luminance(a),
        y = luminance(b);
      return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
    };
    const body = getComputedStyle(document.body),
      primary = getComputedStyle(
        document.querySelector(".match-hero .primary")!,
      ),
      panel = getComputedStyle(document.querySelector(".coach-card")!),
      muted = getComputedStyle(document.querySelector(".coach-card>small")!);
    return {
      body: ratio(body.color, body.backgroundColor),
      action: ratio(primary.color, primary.backgroundColor),
      helper: ratio(muted.color, panel.backgroundColor),
    };
  });
  for (const value of Object.values(ratios))
    expect(value).toBeGreaterThanOrEqual(4.5);
  for (const width of [768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const destination of [
      "Tổng quan CLB",
      "Đội hình",
      "Huấn luyện",
      "Tuyển dụng",
      "Chiến dịch",
      "Giải quốc nội",
      "Quản lý bản lưu",
    ]) {
      await nav(page, destination);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${destination} at ${width}`,
      ).toBe(true);
    }
  }
});

test("hoạt hình: nhân vật nhất quán, buổi tập đã lưu, cảnh CLB và phản ứng sau trận", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await create(page);
  await expect(page.locator(".match-hero .campus-art")).toBeVisible();
  await expect(page.locator(".coach-avatar")).toBeVisible();
  await page
    .getByRole("region", { name: "Khám phá CLB" })
    .getByRole("button", { name: /Sân tập CLB/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Sân tập CLB" }),
  ).toBeVisible();
  const before = await snapshot(page),
    id = before.team.roster[0].templateId;
  const figure = page.locator(".training-selected"),
    appearance = await figure.getAttribute("data-avatar");
  await expect(figure).toHaveAttribute("data-identity", id);
  await page
    .getByRole("button", { name: "Lượt hướng dẫn miễn phí", exact: true })
    .click();
  await expect(figure).toHaveAttribute("data-expression", "happy");
  await expect(figure).toHaveAttribute("data-avatar", appearance!);
  await expect(page.locator(".training-art")).toBeVisible();
  await capture(page, {
    path: "docs/reports/browser-training.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: /Xem 12 thuộc tính và trần/ }).click();
  const profile = page.getByRole("dialog", { name: "Hồ sơ cầu thủ" });
  await expect(profile.locator(".player-character")).toHaveAttribute(
    "data-avatar",
    appearance!,
  );
  await profile.getByRole("button", { name: "Đóng hồ sơ" }).click();
  await page.reload();
  await expect(page.locator(".training-selected")).toHaveAttribute(
    "data-avatar",
    appearance!,
  );
  await expect(page.locator(".training-selected")).toHaveAttribute(
    "data-expression",
    "happy",
  );
  await nav(page, "Đội hình");
  await expect(
    page.locator(".lineup-panel .player-dot .player-character"),
  ).toHaveCount(11);
  await expect(page.locator(".bench-player .player-character")).toHaveCount(5);
  await page
    .locator(".roster-pick")
    .filter({ has: page.locator("input[type=radio]") })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Chi tiết 12 thuộc tính", exact: false })
    .click();
  await expect(
    page.getByRole("dialog").locator(".player-character"),
  ).toHaveAttribute("data-avatar", appearance!);
  await page.keyboard.press("Escape");
  await nav(page, "Tuyển dụng");
  await expect(page.locator(".recruit-card .player-character")).toHaveCount(6);
  await capture(page, {
    path: "docs/reports/browser-cartoon-recruitment.png",
    fullPage: true,
  });
  await nav(page, "Chiến dịch");
  await capture(page, {
    path: "docs/reports/browser-campaign.png",
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Thi đấu →", exact: true })
    .first()
    .click();
  await kickoff(page);
  const field = page.getByRole("img", { name: /Sân 2D phút 0/ }),
    pixels = await field.evaluate((el) =>
      (el as HTMLCanvasElement).toDataURL(),
    );
  const started = await snapshot(page);
  await page.waitForTimeout(250);
  expect(
    await field.evaluate((el) => (el as HTMLCanvasElement).toDataURL()),
  ).toBe(pixels);
  expect(await snapshot(page)).toEqual(started);
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await expect(page.locator(".locker-art")).toBeVisible();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await expect(page.locator(".result-team .player-character")).toHaveCount(3);
  const finished = await snapshot(page),
    score = finished.match.score,
    expression =
      score[0] > score[1] ? "happy" : score[0] < score[1] ? "sad" : "neutral";
  for (const avatar of await page
    .locator(".result-team .player-character")
    .all())
    await expect(avatar).toHaveAttribute("data-expression", expression);
  await page.getByRole("button", { name: "Nhận thưởng & tiếp tục" }).click();
  await expect(
    page.getByRole("heading", { name: "Đã nhận thưởng & lưu" }),
  ).toBeVisible();
  await capture(page, {
    path: "docs/reports/browser-cartoon-result.png",
    fullPage: true,
  });
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 844, height: 390 },
  ]) {
    await page.setViewportSize(viewport);
    for (const destination of [
      "Tổng quan CLB",
      "Đội hình",
      "Huấn luyện",
      "Tuyển dụng",
      "Chiến dịch",
      "Giải quốc nội",
      "Quản lý bản lưu",
    ]) {
      await nav(page, destination);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${destination} at ${viewport.width}`,
      ).toBe(true);
    }
  }
});
