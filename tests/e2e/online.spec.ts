import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
const base = "http://127.0.0.1:5173";
function watchErrors(page: Page, errors: string[]) {
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (message) => {
    // The reconnect scenario deliberately disconnects the network.
    if (
      message.type() === "error" &&
      !message.text().includes("net::ERR_INTERNET_DISCONNECTED")
    )
      errors.push(message.text());
  });
}
async function register(page: Page, name: string) {
  const email = `e2e-${randomUUID()}@example.test`;
  await page.goto("/#online");
  await page
    .getByRole("button", { name: "Tạo tài khoản", exact: true })
    .click();
  await page.getByLabel("Tên hiển thị HLV", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Football!12345");
  await page
    .getByRole("button", { name: "Đăng ký tài khoản", exact: true })
    .click();
  await expect(
    page.getByText("Chờ xác nhận email", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mở thư thử nghiệm" }).click();
  await page
    .getByRole("link", { name: "Xác nhận email", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Xác nhận email của tôi" }).click();
  await expect(
    page.getByRole("heading", { name: "Bắt đầu CLB online." }),
  ).toBeVisible();
  await page.getByLabel("Tên CLB online").fill(name);
  await page
    .getByRole("button", { name: "Tạo CLB online", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Chào mừng trở lại, HLV." }),
  ).toBeVisible();
  return email;
}
async function nav(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Điều hướng online" })
    .getByRole("button", { name, exact: true })
    .click();
}
async function me(page: Page) {
  return (await page.request.get(base + "/api/me")).json();
}
async function room(page: Page, id: string) {
  return (await page.request.get(base + "/api/rooms/" + id)).json();
}
async function capture(page: Page, path: string) {
  await page.evaluate(() => {
    window.scrollTo(0, 0);
    (document.activeElement as HTMLElement)?.blur();
  });
  await page.screenshot({ path, fullPage: true, animations: "disabled" });
}
test("tài khoản, CLB online, quản lý máy chủ, nhiều thiết bị và đặt lại mật khẩu", async ({
  page,
  browser,
}) => {
  const errors: string[] = [];
  watchErrors(page, errors);
  const email = await register(page, "Mây Xanh Online");
  await capture(page, "docs/reports/browser-online-club.png");
  await nav(page, "Tuyển dụng");
  await page
    .getByRole("button", { name: "Tuyển cầu thủ", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Xác nhận giao dịch", exact: true })
    .click();
  await expect
    .poll(async () => (await me(page)).club.career.team.roster.length)
    .toBe(17);
  await nav(page, "Đội bóng");
  await page.getByRole("button", { name: "Huấn luyện", exact: true }).click();
  await page
    .getByRole("button", { name: "Lượt hướng dẫn miễn phí", exact: true })
    .click();
  await expect(page.locator(".training-selected")).toHaveAttribute(
    "data-expression",
    "happy",
  );
  await page.reload();
  await expect(page.locator(".training-selected")).toHaveAttribute(
    "data-expression",
    "happy",
  );
  await nav(page, "Thi đấu");
  await page
    .getByRole("button", { name: "Thi đấu →", exact: true })
    .first()
    .click();
  await page.getByRole("button", { name: "Vào trận", exact: true }).click();
  await page.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }).click();
  await page.getByRole("button", { name: "Xác nhận & bắt đầu hiệp 2" }).click();
  await page.getByRole("button", { name: "Bỏ qua đến kết thúc" }).click();
  await page.getByRole("button", { name: "Nhận thưởng & tiếp tục" }).click();
  await expect
    .poll(async () => (await me(page)).club.career.rewardedMatchCount)
    .toBe(1);
  const saved = await me(page);
  const context = await browser.newContext({ baseURL: base }),
    other = await context.newPage();
  watchErrors(other, errors);
  try {
    await other.goto("/#online");
    await other.getByLabel("Email", { exact: true }).fill(email);
    await other.getByLabel("Mật khẩu", { exact: true }).fill("Football!12345");
    await other.getByRole("button", { name: "Đăng nhập tài khoản" }).click();
    await expect(
      other.getByRole("heading", { name: "Chào mừng trở lại, HLV." }),
    ).toBeVisible();
    expect((await me(other)).club).toEqual(saved.club);
    await page.getByRole("button", { name: "Tài khoản", exact: true }).click();
    await page.getByRole("button", { name: "Đổi mật khẩu qua email" }).click();
    await page.getByRole("button", { name: "Mở thư thử nghiệm" }).click();
    await page
      .getByRole("link", { name: "Đặt lại mật khẩu", exact: true })
      .first()
      .click();
    await page
      .getByLabel("Mật khẩu mới", { exact: true })
      .fill("FootballChanged!123");
    await page.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
    await expect(
      page.getByRole("button", { name: "Đăng nhập tài khoản" }),
    ).toBeVisible();
    await expect(
      other.getByRole("button", { name: "Đăng nhập tài khoản" }),
    ).toBeVisible({ timeout: 10000 });
    await page.getByLabel("Email", { exact: true }).fill(email);
    await page
      .getByLabel("Mật khẩu", { exact: true })
      .fill("FootballChanged!123");
    await page.getByRole("button", { name: "Đăng nhập tài khoản" }).click();
    await expect(
      page.getByRole("heading", { name: "Chào mừng trở lại, HLV." }),
    ).toBeVisible();
    expect((await me(page)).club).toEqual(saved.club);
  } finally {
    await context.close();
  }
  expect(errors).toEqual([]);
});
test("hai HLV đấu PvP thật, reconnect, kế hoạch kín, một kết quả và replay", async ({
  browser,
}) => {
  test.setTimeout(150000);
  const contexts: BrowserContext[] = [];
  const errors: string[] = [];
  try {
    const ca = await browser.newContext({
        baseURL: base,
        viewport: { width: 1440, height: 1000 },
      }),
      cb = await browser.newContext({
        baseURL: base,
        viewport: { width: 1280, height: 900 },
      });
    contexts.push(ca, cb);
    const a = await ca.newPage(),
      b = await cb.newPage();
    watchErrors(a, errors);
    watchErrors(b, errors);
    await register(a, "Sấm Sét Online");
    await register(b, "Sóng Biển Online");
    const beforeA = (await me(a)).club,
      beforeB = (await me(b)).club;
    await nav(a, "PvP");
    await a.getByRole("button", { name: "Tạo phòng giao hữu" }).click();
    await expect(
      a.getByRole("region", { name: "Phòng chờ PvP" }),
    ).toBeVisible();
    const code = await a.getByTestId("room-code").textContent(),
      id = a.url().split("/").at(-1)!;
    await nav(b, "PvP");
    await b.getByLabel("Mã phòng", { exact: true }).fill(code!);
    await b.getByRole("button", { name: "Vào phòng", exact: true }).click();
    await expect(
      a.getByRole("heading", { name: "Sóng Biển Online", exact: true }),
    ).toBeVisible();
    await capture(a, "docs/reports/browser-online-room.png");
    await a.getByRole("button", { name: "Sẵn sàng thi đấu" }).click();
    await b.getByRole("button", { name: "Sẵn sàng thi đấu" }).click();
    await expect(
      a.getByRole("heading", { name: "Ngày thi đấu" }),
    ).toBeVisible();
    await expect(
      b.getByRole("heading", { name: "Ngày thi đấu" }),
    ).toBeVisible();
    await expect(
      a.getByRole("button", { name: "Bỏ qua đến giờ nghỉ" }),
    ).toHaveCount(0);
    await expect(
      b.getByRole("button", { name: "Bắt đầu diễn biến" }),
    ).toHaveCount(0);
    const initial = await room(a, id);
    expect(initial.session.seed).toBe(0);
    await cb.setOffline(true);
    await b.waitForTimeout(2500);
    const advanced = await room(a, id);
    expect(advanced.session.tick).toBeGreaterThan(initial.session.tick);
    await cb.setOffline(false);
    await b.reload();
    await expect(
      b.getByRole("heading", { name: "Ngày thi đấu" }),
    ).toBeVisible();
    const reconnect = await room(b, id);
    expect(reconnect.id).toBe(id);
    expect(reconnect.session.initial).toEqual(initial.session.initial);
    expect(
      reconnect.session.events.slice(0, initial.session.events.length),
    ).toEqual(initial.session.events);
    await expect(a.getByRole("heading", { name: "Phòng thay đồ" })).toBeVisible(
      { timeout: 45000 },
    );
    await expect(
      b.getByRole("heading", { name: "Phòng thay đồ" }),
    ).toBeVisible();
    await a.getByLabel("Tấn công", { exact: true }).selectOption("wings");
    await b.getByLabel("Tấn công", { exact: true }).selectOption("direct");
    const half = await room(b, id),
      incoming = half.session.teams[half.side].bench[1];
    await b.getByLabel("Người đá chính / dự bị").selectOption(incoming);
    await b.getByRole("button", { name: /Gán vị trí 10 ST/ }).click();
    await b.setViewportSize({ width: 390, height: 844 });
    const confirm = b.getByRole("button", { name: "Xác nhận kế hoạch PvP" });
    const bounds = await confirm.boundingBox();
    expect(bounds!.y + bounds!.height).toBeLessThan(844 - 70);
    await b.screenshot({
      path: "docs/reports/browser-online-halftime-mobile.png",
      fullPage: false,
    });
    await confirm.click();
    await expect(
      b.getByRole("button", { name: "Đã gửi — chờ đối thủ" }),
    ).toBeDisabled();
    const hidden = await room(a, id);
    expect(hidden.ownPlan).toBeUndefined();
    expect(hidden.session.teams[1].tactics.attack).toBe("possession");
    await a.getByRole("button", { name: "Xác nhận kế hoạch PvP" }).click();
    await expect(
      a.getByRole("heading", { name: "Giao hữu hoàn tất" }),
    ).toBeVisible({ timeout: 45000 });
    await expect(
      b.getByRole("heading", { name: "Giao hữu hoàn tất" }),
    ).toBeVisible({ timeout: 5000 });
    const finalA = await room(a, id),
      finalB = await room(b, id);
    expect(finalA.session).toEqual(finalB.session);
    expect(finalA.session.tick).toBe(90);
    expect(finalA.session.halfPlans.map((p: any) => p.tactics.attack)).toEqual([
      "wings",
      "direct",
    ]);
    expect(finalA.session.substitutions[1]).toBe(1);
    expect((await me(a)).club).toEqual(beforeA);
    expect((await me(b)).club).toEqual(beforeB);
    expect(
      (await me(a)).history.filter((h: any) => h.roomId === id),
    ).toHaveLength(1);
    expect(
      (await me(b)).history.filter((h: any) => h.roomId === id),
    ).toHaveLength(1);
    const download = a.waitForEvent("download");
    await a.getByRole("button", { name: "Tải replay JSON" }).click();
    const file = await download;
    const { readFile } = await import("node:fs/promises");
    const replay = JSON.parse(await readFile((await file.path())!, "utf8"));
    expect(replay.session).toEqual(finalA.session);
    await capture(a, "docs/reports/browser-online-result.png");
    await a.reload();
    await expect(
      a.getByRole("heading", { name: "Giao hữu hoàn tất" }),
    ).toBeVisible();
    expect((await room(a, id)).session).toEqual(finalA.session);
    expect(
      await b.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    expect(errors).toEqual([]);
  } finally {
    for (const c of contexts) await c.close();
  }
});
