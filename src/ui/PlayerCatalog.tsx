import { PlayerAvatar } from "./PlayerAvatar";
import { useEffect, useState } from "react";
import { LABELS } from "../content/config";
import { instance, TEMPLATES, TEMPLATE_BY_ID } from "../content/players";
import { overall } from "../domain/overall";
import type { Player } from "../domain/types";
import { money } from "./shared";

const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/ø/g, "o")
    .replace(/ł/g, "l")
    .replace(/ı/g, "i")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/ß/g, "ss")
    .replace(/['’]/g, "");
const PAGE_SIZE = 25;
function remembered(key: string, fallback: string) {
  try {
    return sessionStorage.getItem(`cau-truong-catalog-${key}`) ?? fallback;
  } catch {
    return fallback;
  }
}
export function PlayerCatalog({
  managerLevel,
  onProfile,
  standalone = false,
}: {
  managerLevel: number;
  standalone?: boolean;
  onProfile: (p: Player) => void;
}) {
  const [query, setQuery] = useState(() =>
      remembered("query", "").slice(0, 128),
    ),
    [group, setGroup] = useState(() => {
      const value = remembered("group", "ALL");
      return ["ALL", "GK", "DEF", "MID", "FWD"].includes(value) ? value : "ALL";
    }),
    [sort, setSort] = useState(() => {
      const value = remembered("sort", "ovr");
      return ["ovr", "name", "price"].includes(value) ? value : "ovr";
    }),
    [page, setPage] = useState(() => {
      const value = Number(remembered("page", "0"));
      return Number.isSafeInteger(value) && value >= 0 && value < 20
        ? value
        : 0;
    });
  useEffect(() => {
    try {
      for (const [key, value] of Object.entries({ query, group, sort, page }))
        sessionStorage.setItem(`cau-truong-catalog-${key}`, String(value));
    } catch {}
  }, [query, group, sort, page]);
  const results = TEMPLATES.filter(
    (t) =>
      (group === "ALL" || t.group === group) &&
      normalize(
        `${t.name} ${t.provenance?.sourceClub} ${t.provenance?.country}`,
      ).includes(normalize(query)),
  )
    .map((t) => ({
      template: t,
      player: instance(t.templateId, `catalog:${t.templateId}`),
    }))
    .sort(
      (a, b) =>
        (sort === "ovr"
          ? overall(b.player) - overall(a.player)
          : sort === "price"
            ? a.template.buyPrice - b.template.buyPrice
            : a.template.name.localeCompare(b.template.name)) ||
        a.template.templateId.localeCompare(b.template.templateId),
    );
  const last = Math.max(0, Math.ceil(results.length / PAGE_SIZE) - 1),
    current = Math.min(page, last);
  const Container = standalone ? "section" : "details";
  return (
    <Container className="panel catalog">
      {standalone ? (
        <h2>Tra cứu danh mục 500 cầu thủ</h2>
      ) : (
        <summary>Tra cứu danh mục 500 cầu thủ</summary>
      )}
      <p className="muted">
        Chỉ tuyển trong 6 ứng viên của đợt hiện tại. Danh mục gồm các cấp mở
        khóa 1, 3, 5, 8. Tên lấy từ danh sách đã duyệt; chỉ số và vị trí phụ
        được thiết kế cho game. CLB nguồn là thông tin tham khảo, không đồng bộ
        chuyển nhượng.
      </p>
      <div className="action-row">
        <label>
          Tìm cầu thủ
          <input
            aria-label="Tìm trong danh mục"
            value={query}
            placeholder="Tên, CLB nguồn, mã quốc tịch…"
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
          />
        </label>
        <label>
          Nhóm vị trí
          <select
            aria-label="Nhóm danh mục"
            value={group}
            onChange={(e) => {
              setGroup(e.target.value);
              setPage(0);
            }}
          >
            <option value="ALL">Tất cả</option>
            {Object.entries(LABELS.groups).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Sắp xếp
          <select
            aria-label="Sắp xếp danh mục"
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(0);
            }}
          >
            <option value="ovr">OVR giảm dần</option>
            <option value="name">Tên A–Z</option>
            <option value="price">Giá tăng dần</option>
          </select>
        </label>
      </div>
      <p role="status">
        {results.length} / {TEMPLATES.length} cầu thủ · Trang {current + 1}/
        {last + 1}
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th scope="col">Cầu thủ</th>
              <th scope="col">Vị trí</th>
              <th scope="col">OVR</th>
              <th scope="col">Giá tuyển</th>
              <th scope="col">Mở khóa</th>
              <th scope="col">Hồ sơ</th>
            </tr>
          </thead>
          <tbody>
            {results
              .slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
              .map(({ template: t, player: p }) => (
                <tr key={t.templateId}>
                  <td>
                    <PlayerAvatar
                      className="catalog-portrait"
                      identity={t.templateId}
                      portrait
                      kit={t.group === "GK" ? "keeper" : "home"}
                    />
                    <b>{t.name}</b>
                    <small>
                      {t.provenance?.country} · {t.provenance?.sourceClub}
                    </small>
                  </td>
                  <td>{t.positions.join(" / ")}</td>
                  <td>
                    <b className="ovr-badge">{overall(p)}</b>
                  </td>
                  <td>{money(t.buyPrice)}</td>
                  <td>
                    Cấp {t.unlockLevel}
                    {t.unlockLevel > managerLevel ? " · Chưa mở" : ""}
                  </td>
                  <td>
                    <button
                      onClick={() => onProfile(p)}
                      aria-label={`Hồ sơ ${TEMPLATE_BY_ID[p.templateId].name}`}
                    >
                      Chi tiết
                    </button>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      {results.length === 0 && <p>Không có cầu thủ phù hợp.</p>}
      <div className="action-row">
        <button disabled={current === 0} onClick={() => setPage(current - 1)}>
          Trang trước
        </button>
        <button
          disabled={current === last}
          onClick={() => setPage(current + 1)}
        >
          Trang sau
        </button>
      </div>
    </Container>
  );
}
