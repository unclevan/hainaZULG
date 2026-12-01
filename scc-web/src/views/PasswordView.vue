<script setup lang="ts">
import { reactive, ref } from "vue";
import { ElMessage } from "element-plus";
import { useDemoStore } from "@/domain/store";
import { changeDemoPassword, validateDemoPassword } from "@/domain/demoCredentials";
import { isSupplierRole, roleLabels } from "@/shared/navigation";

const demo = useDemoStore();
const form = reactive({ oldPassword: "", newPassword: "", confirmPassword: "" });
const submitting = ref(false);
const loginName = () => ({ admin: "admin", reviewer: "reviewer", finance: "finance", supplier: demo.activeSupplier?.code || "", supplier_finance: "13800000001" })[demo.role];
function reset() { Object.assign(form, { oldPassword: "", newPassword: "", confirmPassword: "" }); }
async function submit() {
  if (!form.oldPassword || !form.newPassword || !form.confirmPassword) { ElMessage.warning("请填写完整的密码信息"); return; }
  const problem = validateDemoPassword(form.newPassword, loginName());
  if (problem) { ElMessage.warning(problem); return; }
  if (form.confirmPassword !== form.newPassword) { ElMessage.warning("两次输入的密码不一致"); return; }
  submitting.value = true;
  try { await changeDemoPassword(demo.role, form.oldPassword, form.newPassword); ElMessage.success("密码修改成功"); reset(); }
  catch (error) { ElMessage.error((error as Error).message); }
  finally { submitting.value = false; }
}
</script>

<template>
  <div class="password-page">
    <el-card shadow="hover" class="password-card">
      <template #header><h3>修改密码</h3></template>
      <div class="password-content">
        <div class="account-line"><span>当前账号</span><strong>{{ roleLabels[demo.role] }}</strong><span>登录名 {{ loginName() }}<template v-if="isSupplierRole(demo.role)"> · {{ demo.activeSupplier?.name }}</template></span></div>
        <el-form label-width="96px" @submit.prevent="submit">
          <el-form-item label="旧密码" required><el-input v-model="form.oldPassword" type="password" show-password autocomplete="current-password" placeholder="请输入当前密码" /></el-form-item>
          <el-form-item label="新密码" required><el-input v-model="form.newPassword" type="password" show-password autocomplete="new-password" placeholder="请输入新密码" /></el-form-item>
          <el-form-item label="确认密码" required><el-input v-model="form.confirmPassword" type="password" show-password autocomplete="new-password" placeholder="请再次输入新密码" @keyup.enter="submit" /></el-form-item>
          <el-form-item><el-button type="primary" :loading="submitting" @click="submit">保存</el-button><el-button @click="reset">重置</el-button></el-form-item>
        </el-form>
        <ul class="password-rules"><li>长度 8～20 位；</li><li>大写字母、小写字母、数字、特殊字符四类中至少包含三类；</li><li>不能包含空白字符；</li><li>不能与登录名或当前密码相同。</li></ul>
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.password-card { min-height: 540px; }.password-card h3 { margin: 0; font-size: 17px; color: #17345b; }.password-content { width: min(520px,100%); margin: 20px auto; }.account-line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 10px; margin-bottom: 20px; padding: 12px 16px; border: 1px solid #e8edf3; border-radius: 10px; background: #f7f9fc; font-size: 13px; color: #718399; }.account-line strong { color: #17345b; font-size: 15px; }.password-rules { margin: 4px 0 0; padding-left: 18px; color: #718399; font-size: 12px; line-height: 1.9; }
</style>
