<script setup lang="ts">
import { ref } from "vue";
import { useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import { Lock, User } from "@element-plus/icons-vue";
import { useDemoStore } from "@/domain/store";
import SiteCopyright from "@/shared/SiteCopyright.vue";
import { useTabsStore } from "@/shared/tabs";
import type { DemoRole } from "@/domain/types";
import { defaultRole, portal, portalName, portalRoles } from "@/shared/portal";
import { verifyDemoPassword } from "@/domain/demoCredentials";
const portalLogo = `${import.meta.env.BASE_URL}portal-${portal}.png`;

const router = useRouter();
const store = useDemoStore();
const tabs = useTabsStore();
const role = ref<DemoRole>(defaultRole);
const accountForRole: Record<DemoRole, string> = {
  supplier: "0004700",
  supplier_finance: "13800000001",
  reviewer: "reviewer",
  finance: "finance",
  admin: "admin"
};
const account = ref(accountForRole[defaultRole]);
const password = ref("Haina2027");
const loginHint = portal === "psi" ? "Purchasing, Sales and Inventory Management" : "Supply Chain Collaboration";
async function enter() {
  if (!account.value || !password.value) { ElMessage.warning("请填写账号和密码"); return; }
  const matched = portalRoles.find(item => accountForRole[item] === account.value.trim());
  if (matched) role.value = matched;
  if (!matched || !await verifyDemoPassword(role.value, password.value)) { ElMessage.warning("账号或密码不正确"); return; }
  store.setRole(role.value);
  tabs.reset();
  router.push("/overview");
  ElMessage.success("登录成功");
}
</script>

<template>
  <div class="login-page">
    <div class="login-left">
      <div class="login-center"><div class="login-brand"><img class="login-logo" :src="portalLogo" :alt="`${portalName}标志`" /><span><strong>海纳</strong><small>{{ portalName }}</small></span></div></div>
      <div class="login-foot"><SiteCopyright dark /></div>
    </div>
    <div class="login-right"><div class="login-panel">
      <h2>欢迎使用<br />{{ portal === 'psi' ? '海纳运营后台' : '海纳供应链协同平台' }}</h2><p class="login-subtitle">{{ loginHint }}</p>
      <label class="login-label">{{ portal === 'psi' ? '账号' : '供应商编码 / 子账号手机号' }}</label>
      <el-input v-model="account" size="large" :prefix-icon="User" placeholder="请输入账号" />
      <label class="login-label">密码</label>
      <el-input v-model="password" size="large" :prefix-icon="Lock" type="password" show-password placeholder="请输入密码" @keyup.enter="enter" />
      <el-button type="primary" size="large" class="login-submit" @click="enter">登录</el-button>
      <p class="login-note">演示账号已预填：{{ accountForRole[defaultRole] }} / Haina2027，直接点击“登录”即可体验。</p>
    </div></div>
  </div>
</template>

<style scoped>
.login-page { min-height: 100vh; display: grid; grid-template-columns: minmax(450px, 54%) 1fr; background: #fff; }
.login-left { position: relative; overflow: hidden; display: flex; flex-direction: column; padding: 38px 55px 30px; color: #fff; background: radial-gradient(circle at 90% 12%, #2d658f 0,transparent 34%), linear-gradient(145deg,#10263d,#133b5b 62%,#0c2742); }
.login-left::after { content: ""; position: absolute; width: 480px; height: 480px; right: -260px; bottom: -300px; border-radius: 50%; border: 1px solid rgba(255,255,255,.1); box-shadow: 0 0 0 70px rgba(255,255,255,.025),0 0 0 145px rgba(255,255,255,.02); }
.login-brand { display: flex; align-items: center; gap: 11px; z-index: 1; }.login-logo { width: 43px; height: 43px; display: grid; place-items: center; border-radius: 12px; background: #2e89d0; font: 700 26px Georgia,serif; }.login-brand > span:last-child { display: flex; flex-direction: column; }.login-brand strong { font-size: 20px; letter-spacing: .14em; }.login-brand small { color: #a6c0d5; font-size: 10px; }
.login-center { position: relative; z-index: 1; flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; min-width: 0; padding: 42px 0; text-align: center; }
.login-copy { max-width: 100%; }.login-kicker { color: #85c8fa; font-size: 11px; font-weight: 700; letter-spacing: .19em; text-transform: uppercase; }.login-copy h1 { margin: 17px 0 20px; font-size: clamp(38px,4vw,54px); line-height: 1.3; letter-spacing: -.035em; }.login-copy p { margin: 0; color: #a8c0d4; font-size: 14px; line-height: 2; }
.login-illustration { position: relative; display: flex; justify-content: center; align-items: center; gap: 8px; margin-top: 50px; }.flow-card { min-width: 145px; padding: 17px; border: 1px solid rgba(255,255,255,.13); border-radius: 12px; background: rgba(255,255,255,.08); backdrop-filter: blur(10px); }.flow-card span { display: block; color: #86c6f1; font: 700 10px ui-monospace,monospace; }.flow-card strong { display: block; margin: 8px 0 5px; font-size: 14px; }.flow-card small { color: #a3bfd3; font-size: 10px; white-space: nowrap; }.flow-line { width: 28px; border-top: 1px dashed #6fa9cb; }.login-foot { position: relative; z-index: 1; color: #7fa2bb; font-size: 11px; }
.login-right { display: grid; place-items: center; padding: 48px 30px; }.login-panel { width: min(430px,100%); }.login-meta { display: flex; align-items: center; gap: 8px; color: #288659; font-size: 12px; font-weight: 600; }.login-panel h2 { margin: 18px 0 8px; color: #24374c; font-size: 29px; }.login-subtitle { margin: 0 0 26px; color: #8595a8; font-size: 13px; }.role-tabs { display: grid; grid-template-columns: repeat(3,1fr); gap: 9px; margin-bottom: 28px; }.role-tabs button { display: flex; flex-direction: column; gap: 5px; padding: 12px 9px; border: 1px solid #e3e9f0; border-radius: 9px; background: #fff; color: #4b5e73; text-align: left; }.role-tabs button.selected { border-color: #3688d7; background: #f0f7ff; color: #2169b7; box-shadow: 0 0 0 2px rgba(54,136,215,.08); }.role-tabs strong { font-size: 13px; }.role-tabs small { color: #94a2b3; font-size: 10px; white-space: nowrap; }.login-label { display: block; margin: 17px 0 8px; color: #516478; font-size: 12px; font-weight: 650; }.optional { float: right; color: #a3b0bf; font-weight: 400; }.sms-row { display: flex; gap: 9px; }.sms-row .el-input { flex: 1; }.sms-row .el-button { flex: 0 0 auto; }.sms-hint { margin: 6px 0 0; color: #2b8d69; font-size: 11px; }.login-submit { width: 100%; margin-top: 26px; height: 44px; font-weight: 650; }.login-submit .el-icon { margin-left: 8px; }.login-note { margin-top: 22px; padding: 12px 14px; border-radius: 8px; background: #f5f8fb; color: #93a0b0; font-size: 11px; line-height: 1.65; }
.role-tabs.role-tabs-two { grid-template-columns: repeat(2, 1fr); }
@media (max-width: 1180px) { .login-illustration { display: none; } }
@media (max-width: 950px) { .login-page { grid-template-columns: 1fr; }.login-left { min-height: 320px; padding: 24px; }.login-center { padding: 32px 0; }.login-copy h1 { font-size: 30px; margin: 9px 0; }.login-copy p { font-size: 12px; }.login-illustration { display: none; }.login-right { padding: 35px 18px; } }
.login-left { background: linear-gradient(160deg, #003F88 0%, #064779 58%, #285340 100%); }
.login-left::after { display: none; }
.login-center { padding: 24px 0; }
.login-brand { gap: 20px; }
.login-logo { width: 88px; height: 88px; flex: 0 0 88px; object-fit: contain; background: transparent; border-radius: 0; }
.login-brand strong { font-size: 36px; }
.login-brand small { color: #e3eef0; font-size: 18px; }
.login-panel h2 { line-height: 1.35; color: #003F88; }
.login-submit { min-height: 52px; }
.login-panel .el-input__wrapper { min-height: 52px; }
@media (max-width: 950px) { .login-left { min-height: 250px; }.login-logo { width: 68px; height: 68px; flex-basis: 68px; }.login-brand strong { font-size: 28px; }.login-brand small { font-size: 14px; } }
</style>
