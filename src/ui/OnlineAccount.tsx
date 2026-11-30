import { useState } from "react";
import { api } from "../online/api";
import type { Account } from "../online/types";
import { CampusArt } from "./ClubArt";
interface Props {
  user: Account | null;
  localMail: boolean;
  onRefresh: () => Promise<void>;
  onMessage: (text: string) => void;
}
export function OnlineAccount({
  user,
  localMail,
  onRefresh,
  onMessage,
}: Props) {
  const query = new URLSearchParams(location.search),
    verify = query.get("verify"),
    reset = query.get("reset");
  const [form, setForm] = useState<"login" | "register" | "forgot">("login"),
    [email, setEmail] = useState(user?.email ?? ""),
    [password, setPassword] = useState(""),
    [name, setName] = useState(user?.displayName ?? ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [mail, setMail] = useState<
      { kind: string; url: string; created_at: string }[]
    >([]);
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const clearLink = () => {
    history.replaceState(null, "", `${location.pathname}#online`);
  };
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      if (reset) {
        await api("/auth/reset", { token: reset, password });
        clearLink();
        setPassword("");
        onMessage("Đã đổi mật khẩu. Hãy đăng nhập lại.");
      } else if (form === "forgot") {
        const r = await api<{ message: string }>("/auth/forgot", { email });
        onMessage(r.message);
      } else {
        await api(`/auth/${form}`, {
          email,
          password,
          ...(form === "register" ? { displayName: name } : {}),
        });
        setPassword("");
      }
      await onRefresh();
    });
  }
  return (
    <div className="online-account-layout">
      <section className="online-intro">
        <p className="eyebrow">CẦU TRƯỜNG ONLINE</p>
        <h1>
          Đội bóng của bạn.
          <br />
          Đối thủ là bạn bè.
        </h1>
        <p>Tạo CLB, phát triển cầu thủ và cùng bước vào một trận đấu.</p>
        <CampusArt />
        <small>
          CLB online được máy chủ lưu riêng với các ô chơi đơn trên máy.
        </small>
      </section>
      <section className="panel account-panel" aria-label="Tài khoản online">
        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        {verify ? (
          <>
            <h2>Xác nhận email</h2>
            <p>Xác nhận liên kết để mở CLB online.</p>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                void run(async () => {
                  await api("/auth/verify", { token: verify });
                  clearLink();
                  onMessage("Đã xác nhận email.");
                  await onRefresh();
                })
              }
            >
              Xác nhận email của tôi
            </button>
          </>
        ) : reset ? (
          <form onSubmit={(e) => void submit(e)}>
            <h2>Đặt mật khẩu mới</h2>
            <label>
              Mật khẩu mới
              <input
                type="password"
                autoComplete="new-password"
                minLength={10}
                maxLength={128}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <button className="primary" disabled={busy}>
              Lưu mật khẩu mới
            </button>
          </form>
        ) : user ? (
          <>
            <p className="eyebrow">HỒ SƠ HLV</p>
            <h2>{user.displayName}</h2>
            <p>{user.email}</p>
            <span className="pill">
              {user.verified ? "Email đã xác nhận" : "Chờ xác nhận email"}
            </span>
            {!user.verified && (
              <>
                <p>Mở email để xác nhận tài khoản trước khi tạo CLB.</p>
                <button
                  disabled={busy}
                  onClick={() =>
                    void run(async () => {
                      await api("/auth/resend", {});
                      onMessage("Đã tạo lại liên kết xác nhận.");
                    })
                  }
                >
                  Gửi lại email xác nhận
                </button>
              </>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await api("/profile", { displayName: name });
                  onMessage("Đã lưu tên HLV.");
                  await onRefresh();
                });
              }}
            >
              <label>
                Tên hiển thị HLV
                <input
                  required
                  minLength={2}
                  maxLength={32}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <button disabled={busy}>Lưu tên HLV</button>
            </form>
            <div className="action-row">
              <button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await api("/auth/forgot", { email: user.email });
                    onMessage(
                      "Đã yêu cầu liên kết đặt lại mật khẩu. Kiểm tra email.",
                    );
                  })
                }
              >
                Đổi mật khẩu qua email
              </button>
              <button
                disabled={busy}
                onClick={() =>
                  void run(async () => {
                    await api("/auth/logout", {});
                    await onRefresh();
                    onMessage("Đã đăng xuất.");
                  })
                }
              >
                Đăng xuất
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="segmented">
              <button
                aria-pressed={form === "login"}
                onClick={() => setForm("login")}
              >
                Đăng nhập
              </button>
              <button
                aria-pressed={form === "register"}
                onClick={() => setForm("register")}
              >
                Tạo tài khoản
              </button>
            </div>
            <form onSubmit={(e) => void submit(e)}>
              <h2>
                {form === "register"
                  ? "Chào mừng HLV mới"
                  : form === "forgot"
                    ? "Quên mật khẩu"
                    : "Trở lại CLB của bạn"}
              </h2>
              {form === "register" && (
                <label>
                  Tên hiển thị HLV
                  <input
                    required
                    minLength={2}
                    maxLength={32}
                    autoComplete="nickname"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
              )}
              <label>
                Email
                <input
                  required
                  type="email"
                  maxLength={254}
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              {form !== "forgot" && (
                <label>
                  Mật khẩu
                  <input
                    required
                    type="password"
                    minLength={10}
                    maxLength={128}
                    autoComplete={
                      form === "register" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </label>
              )}
              <button className="primary" disabled={busy}>
                {busy
                  ? "Đang xử lý…"
                  : form === "register"
                    ? "Đăng ký tài khoản"
                    : form === "forgot"
                      ? "Gửi liên kết đặt lại"
                      : "Đăng nhập tài khoản"}
              </button>
            </form>
            <button
              className="text-button"
              onClick={() => {
                setForm(form === "forgot" ? "login" : "forgot");
                setError("");
              }}
            >
              {form === "forgot" ? "Trở về đăng nhập" : "Quên mật khẩu?"}
            </button>
          </>
        )}
        {localMail && user && (
          <div className="local-mail">
            <p className="muted">
              Chế độ phát triển localhost: thư được giữ trong hộp thư thử nghiệm
              của tài khoản này.
            </p>
            <button
              disabled={busy}
              onClick={() =>
                void run(async () =>
                  setMail(
                    (await api<{ messages: typeof mail }>("/dev/mail"))
                      .messages,
                  ),
                )
              }
            >
              Mở thư thử nghiệm
            </button>
            {mail.map((m, i) => (
              <p key={i}>
                <a href={m.url}>
                  {m.kind === "verify" ? "Xác nhận email" : "Đặt lại mật khẩu"}
                </a>
              </p>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
