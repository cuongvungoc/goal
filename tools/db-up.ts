import { spawnSync } from "node:child_process";
const run = (args: string[]) => spawnSync("docker", args, { stdio: "inherit" });
const exists =
  spawnSync("docker", ["inspect", "goal-online-postgres"], { stdio: "ignore" })
    .status === 0;
const result = exists
  ? run(["start", "goal-online-postgres"])
  : run([
      "run",
      "-d",
      "--name",
      "goal-online-postgres",
      "-p",
      "127.0.0.1:54329:5432",
      "-e",
      "POSTGRES_USER=goal",
      "-e",
      "POSTGRES_PASSWORD=goal_local_only",
      "-e",
      "POSTGRES_DB=goal",
      "-v",
      "goal_online_pg:/var/lib/postgresql/data",
      "postgres:17@sha256:97fb53376be3e4fb1a8a61421daa69dcc3bf2fa39bda3259f5245f9a455af1a9",
    ]);
if (result.status !== 0) process.exit(result.status ?? 1);
for (let i = 0; i < 30; i++) {
  if (
    spawnSync(
      "docker",
      [
        "exec",
        "goal-online-postgres",
        "pg_isready",
        "-U",
        "goal",
        "-d",
        "goal",
      ],
      { stdio: "ignore" },
    ).status === 0
  ) {
    console.log("PostgreSQL sẵn sàng ở 127.0.0.1:54329");
    process.exit(0);
  }
  await new Promise((r) => setTimeout(r, 500));
}
throw new Error(
  "PostgreSQL chưa sẵn sàng; kiểm tra docker logs goal-online-postgres",
);
