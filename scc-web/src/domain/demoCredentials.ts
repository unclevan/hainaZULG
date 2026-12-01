import type { DemoRole } from "./types";

const key = (role: DemoRole) => `haina-demo-credential-${role}`;
async function digest(value: string) {
  const bytes = new TextEncoder().encode(value);
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
}
export async function verifyDemoPassword(role: DemoRole, value: string) {
  const saved = localStorage.getItem(key(role));
  return saved ? saved === await digest(value) : value === "Haina2027";
}
export async function changeDemoPassword(role: DemoRole, oldPassword: string, newPassword: string) {
  if (!await verifyDemoPassword(role, oldPassword)) throw new Error("当前密码不正确");
  if (oldPassword === newPassword) throw new Error("新密码不能与当前密码相同");
  localStorage.setItem(key(role), await digest(newPassword));
}
export function validateDemoPassword(value: string, account: string) {
  if (value.length < 8 || value.length > 20) return "长度需为 8～20 位";
  if (/\s/.test(value)) return "密码不能包含空白字符";
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d\s]/].filter(pattern => pattern.test(value)).length;
  if (classes < 3) return "大写字母、小写字母、数字、特殊字符四类中至少包含三类";
  if (value.toLowerCase() === account.toLowerCase()) return "密码不能与登录名相同";
  return "";
}
