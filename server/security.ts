import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export const token = () => randomBytes(32).toString("hex");
export function text(v: unknown, label: string, min = 1, max = 200): string {
  if (typeof v !== "string" || v.trim().length < min || v.trim().length > max)
    throw new ApiError(400, `${label} cần ${min}–${max} ký tự`);
  return v.trim();
}
export function object(v: unknown, allowed: string[]): Record<string, unknown> {
  if (
    !v ||
    typeof v !== "object" ||
    Array.isArray(v) ||
    Object.keys(v).some((k) => !allowed.includes(k))
  )
    throw new ApiError(400, "Lệnh chứa trường không hợp lệ");
  return v as Record<string, unknown>;
}
export function email(v: unknown) {
  const s = text(v, "Email", 3, 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) || /[<>()\[\],;:"\\]/.test(s))
    throw new ApiError(400, "Email không hợp lệ");
  return s;
}
export function password(v: unknown): string {
  if (typeof v !== "string" || v.length < 10 || Buffer.byteLength(v) > 128)
    throw new ApiError(400, "Mật khẩu cần từ 10 ký tự, tối đa 128 byte");
  return v;
}
function derive(value: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(
      value,
      salt,
      64,
      { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}
export async function hashPassword(value: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await derive(password(value), salt)).toString("hex")}`;
}
export async function matchesPassword(value: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const calculated = await derive(value, salt);
  return (
    hash.length === 128 && timingSafeEqual(calculated, Buffer.from(hash, "hex"))
  );
}
export function uuid(v: unknown) {
  const s = text(v, "Mã lệnh", 36, 36);
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      s,
    )
  )
    throw new ApiError(400, "Mã lệnh không hợp lệ");
  return s;
}
