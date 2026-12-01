<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { Download, Plus, Search } from "@element-plus/icons-vue";
import PageHeading from "@/shared/PageHeading.vue";
import ResultListFooter from "@/shared/ResultListFooter.vue";
import StatusPill from "@/shared/StatusPill.vue";
import { useDemoStore } from "@/domain/store";
import type { Supplier } from "@/domain/types";

const store = useDemoStore();
const router = useRouter();
const keyword = ref("");
const filterStatus = ref<string[]>([]);
const currentPage = ref(1);
const dialogOpen = ref(false);
const createForm = reactive({ name: "", category: "食品经销" as Supplier["category"], supplierRoles: [] as string[], creditCode: "", phone: "" });
const supplierRoleOptions = ["食品供应商", "百货供应商", "服务供应商"];
const qualificationRisk = (supplier: Supplier) => supplier.qualifications.some(item => item.status === "expired") ? "已过期" : supplier.qualifications.some(item => item.status === "expiring") ? "即将到期" : "正常";
const roleNames = (supplier: Supplier) => supplier.supplierRoles?.length ? supplier.supplierRoles : [supplier.category === "百货" ? "百货供应商" : "食品供应商"];
const filtered = computed(() => store.suppliers.filter(s => {
  const matchesText = !keyword.value || `${s.name}${s.code}${s.creditCode}`.toLowerCase().includes(keyword.value.toLowerCase());
  return matchesText && (!filterStatus.value.length || filterStatus.value.includes(s.submissionStatus));
}));
const paged = computed(() => filtered.value.slice((currentPage.value - 1) * 10, currentPage.value * 10));
watch([keyword, filterStatus], () => { currentPage.value = 1; });
async function createSupplier() {
  if (!createForm.name.trim()) { ElMessage.warning("请输入供应商名称"); return; }
  if (!createForm.supplierRoles.length) { ElMessage.warning("请选择供应链角色"); return; }
  const code = createForm.creditCode.trim().toUpperCase();
  if (!/^[0-9A-HJ-NP-RT-UW-Y]{18}$/.test(code)) { ElMessage.warning("请输入正确的 18 位统一社会信用代码"); return; }
  if (store.suppliers.some(item => item.creditCode.toUpperCase() === code)) { ElMessage.warning("统一社会信用代码已被其他供应商使用"); return; }
  if (store.suppliers.some(item => item.name === createForm.name.trim())) {
    try { await ElMessageBox.confirm("已有同名供应商，请核验是否仍需新增。", "供应商名称重复", { type: "warning", confirmButtonText: "仍然新增", cancelButtonText: "返回修改" }); }
    catch { return; }
  }
  const result = store.addSupplier({ name: createForm.name.trim(), category: createForm.category, supplierRoles: [...createForm.supplierRoles], creditCode: code, phone: createForm.phone.trim() });
  dialogOpen.value = false;
  Object.assign(createForm, { name: "", category: "食品经销", supplierRoles: [], creditCode: "", phone: "" });
  try {
    await ElMessageBox.confirm(`供应商 ${result.code} 已创建。是否现在开通主账号？`, "新增供应商", { type: "success", confirmButtonText: "开通主账号", cancelButtonText: "稍后" });
    store.openMainAccount(result.id);
    ElMessage.success("主账号已开通");
  } catch { /* supplier remains without an account */ }
  router.push(`/suppliers/${result.id}`);
}
function openMain(supplier: Supplier) {
  store.openMainAccount(supplier.id);
  ElMessage.success(`${supplier.code} 主账号已开通`);
}
function exportDemo() {
  const lines = ["供应商编码,供应商名称,经营类型,年度更新状态,资料完整度", ...filtered.value.map(s => `${s.code},${s.name},${s.category},${s.submissionStatus},${s.completion}%`)];
  const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = "供应商名录.csv"; link.click(); URL.revokeObjectURL(url);
}
</script>

<template>
  <div><PageHeading eyebrow="SUPPLIER DIRECTORY / 基础资料" title="供应商名录" description="集中管理供应商档案，跟踪 2027 年度资料更新进度。">
    <el-button @click="exportDemo"><el-icon><Download /></el-icon> 导出当前列表</el-button>
    <el-button v-if="store.role === 'admin'" type="primary" @click="dialogOpen = true"><el-icon><Plus /></el-icon> 新增供应商</el-button>
  </PageHeading>
  <div class="list-insights"><div class="insight"><span>资料年度</span><strong>2027</strong><small>当前统计的年度资料</small></div><div class="insight"><span>供应商总数</span><strong>{{ store.suppliers.length }}</strong><small>家供应商</small></div><div class="insight"><span>已提交</span><strong>{{ store.suppliers.filter(s => s.submissionStatus === 'pending' || s.submissionStatus === 'approved').length }}</strong><small>含待审核与已通过</small></div><div class="insight"><span>待补正</span><strong>{{ store.suppliers.filter(s => s.submissionStatus === 'returned').length }}</strong><small>需供应商重新提交</small></div></div>
  <section class="surface"><div class="surface-header"><div><h2>供应商列表</h2><p>按编码、名称或年度状态查找供应商</p></div><span class="muted small-text">共 {{ filtered.length }} 条</span></div>
    <div class="toolbar"><el-input v-model="keyword" :prefix-icon="Search" clearable placeholder="搜索名称、编码或统一社会信用代码" style="width: 300px" /><el-select v-model="filterStatus" multiple collapse-tags collapse-tags-tooltip placeholder="年度更新状态" clearable style="width: 185px"><el-option label="未开始" value="not_started" /><el-option label="草稿中" value="draft" /><el-option label="待审核" value="pending" /><el-option label="待补正" value="returned" /><el-option label="已通过" value="approved" /></el-select><div class="toolbar-spacer"></div><el-button text @click="keyword = ''; filterStatus = []">清空筛选</el-button></div>
    <div class="table-wrap"><el-table :data="paged" row-key="id" style="width: 100%" empty-text="没有符合条件的供应商">
      <el-table-column prop="code" label="供应商编码" width="130"><template #default="{ row }"><span class="code-text">{{ row.code }}</span></template></el-table-column>
      <el-table-column label="供应商名称" min-width="210"><template #default="{ row }"><el-link type="primary" :underline="false" @click="router.push(`/suppliers/${row.id}`)">{{ row.name }}</el-link></template></el-table-column>
      <el-table-column prop="category" label="供应商类别" width="115" />
      <el-table-column label="供应链角色" min-width="150"><template #default="{ row }"><el-tag v-for="role in roleNames(row)" :key="role" type="info" effect="plain" style="margin-right:5px">{{ role }}</el-tag></template></el-table-column>
      <el-table-column label="合作状态" width="100"><template #default="{ row }"><el-tag :type="row.status === 'active' ? 'success' : 'info'">{{ row.status === 'active' ? '合作中' : '已停用' }}</el-tag></template></el-table-column>
      <el-table-column label="年度更新状态" width="120"><template #default="{ row }"><StatusPill :value="row.submissionStatus" /></template></el-table-column>
      <el-table-column label="资料完整度" width="160"><template #default="{ row }"><div class="progress-cell"><el-progress :percentage="row.completion" :stroke-width="7" :show-text="false" color="#285340" /><span>{{ row.completion }}%</span></div></template></el-table-column>
      <el-table-column label="证照风险" width="105"><template #default="{ row }"><el-tag :type="qualificationRisk(row) === '正常' ? 'success' : 'warning'">{{ qualificationRisk(row) }}</el-tag></template></el-table-column>
      <el-table-column label="主账号状态" width="110"><template #default="{ row }"><el-tag :type="row.mainAccountOpened === false ? 'info' : 'success'">{{ row.mainAccountOpened === false ? '未开通' : '已开通' }}</el-tag></template></el-table-column>
      <el-table-column prop="lastUpdated" label="最近更新时间" width="130" />
      <el-table-column label="操作" width="230" fixed="right"><template #default="{ row }"><el-button size="small" type="primary" plain @click="router.push(`/suppliers/${row.id}`)">查看档案</el-button><el-button v-if="row.mainAccountOpened === false && store.role === 'admin'" size="small" type="primary" plain @click="openMain(row)">开通主账号</el-button><el-button v-else-if="store.role === 'admin'" size="small" type="primary" plain @click="router.push('/accounts')">账号管理</el-button></template></el-table-column>
    </el-table></div><ResultListFooter v-model:page="currentPage" :total="filtered.length" />
  </section>
  <el-dialog v-model="dialogOpen" title="新增供应商" width="600px"><div class="info-note" style="margin-bottom: 19px">新增供应商按现行规则分配七位编码；这里只建档案，主账号另行开通。</div><el-form label-position="top"><el-form-item label="供应商名称" required><el-input v-model="createForm.name" maxlength="200" placeholder="请输入企业全称" /></el-form-item><el-form-item label="供应商类别" required><el-radio-group v-model="createForm.category"><el-radio label="食品经销" value="食品经销" /><el-radio label="食品生产" value="食品生产" /><el-radio label="百货" value="百货" /><el-radio label="综合" value="综合" /></el-radio-group></el-form-item><el-form-item label="供应链角色" required><el-checkbox-group v-model="createForm.supplierRoles"><el-checkbox v-for="role in supplierRoleOptions" :key="role" :label="role" :value="role" /></el-checkbox-group></el-form-item><el-form-item label="统一社会信用代码" required><el-input v-model="createForm.creditCode" maxlength="18" placeholder="18 位，自动转为大写" @input="createForm.creditCode = createForm.creditCode.replace(/\s/g, '').toUpperCase()" /></el-form-item><el-form-item label="企业联系电话"><el-input v-model="createForm.phone" placeholder="手机号或座机号" /></el-form-item></el-form><template #footer><el-button @click="dialogOpen = false">取消</el-button><el-button type="primary" @click="createSupplier">创建供应商</el-button></template></el-dialog>
  </div>
</template>

<style scoped>
.list-insights { display: grid; grid-template-columns: repeat(4,minmax(0,1fr)); gap: 16px; margin-bottom: 18px; }.insight { display: flex; align-items: baseline; gap: 9px; padding: 18px 21px; border: 1px solid #e9edf3; border-radius: 11px; background: #fff; }.insight span { flex: 1; color: #8795a7; font-size: 12px; }.insight strong { color: #003f88; font-size: 24px; }.insight small { color: #a4b0be; font-size: 10px; }.progress-cell { display: flex; align-items: center; gap: 8px; }.progress-cell .el-progress { flex: 1; }.progress-cell span { width: 32px; color: #8191a3; font-size: 11px; }@media (max-width: 1050px) { .list-insights { grid-template-columns: repeat(2,1fr); } }@media (max-width: 760px) { .list-insights { grid-template-columns: 1fr; }.insight small { display: none; }.toolbar .el-input,.toolbar .el-select { width: 100% !important; } }
</style>
