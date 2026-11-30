import type { Command } from "../application/commands";
export class OnlineError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function api<T>(path: string, input?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: input === undefined ? "GET" : "POST",
      credentials: "same-origin",
      headers:
        input === undefined ? {} : { "Content-Type": "application/json" },
      body: input === undefined ? undefined : JSON.stringify(input),
    });
  } catch {
    throw new OnlineError(
      0,
      "Mất kết nối máy chủ. Kiểm tra mạng rồi thử lại; tiến trình online vẫn được giữ.",
    );
  }
  let data: any;
  try {
    data = await response.json();
  } catch {
    throw new OnlineError(
      response.status,
      "Chưa kết nối được dịch vụ online. Hãy khởi động backend và PostgreSQL.",
    );
  }
  if (!response.ok)
    throw new OnlineError(
      response.status,
      data.error ?? "Yêu cầu chưa thành công",
    );
  return data as T;
}
export function wireCommand(command: Command): unknown {
  if (command.type === "TEAM") {
    const { formation, lineup, bench, tactics } = command.team;
    return { type: "TEAM", team: { formation, lineup, bench, tactics } };
  }
  if (command.type === "BEGIN") {
    const { kind, nodeId } = command;
    return { type: "BEGIN", kind, nodeId };
  }
  if (command.type === "SETTLE") return { type: "SETTLE" };
  return command;
}
