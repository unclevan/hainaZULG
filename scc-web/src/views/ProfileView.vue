<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage, ElMessageBox } from "element-plus";
import { ArrowLeft, Check, Document } from "@element-plus/icons-vue";
import BrandQualificationsPanel from "@/shared/BrandQualificationsPanel.vue";
import { useBrandStore } from "@/domain/brands";
import PageHeading from "@/shared/PageHeading.vue";
import StatusPill from "@/shared/StatusPill.vue";
import { useDemoStore } from "@/domain/store";
import type { Qualification, Supplier } from "@/domain/types";

const store = useDemoStore();
const route = useRoute();
const router = useRouter();
const supplier = computed(() => route.params.id ? store.getSupplier(String(route.params.id)) : store.activeSupplier);
const editable = computed(() => store.role === "supplier" && !route.params.id);
const form = reactive({ name: "", category: "食品" as Supplier["category"], supplierRoles: [] as string[], creditCode: "", legalPerson: "", phone: "", email: "", postalCode: "", registerPostalCode: "", registeredAddress: "", businessAddress: "", bankName: "", bankAccount: "", registeredCapital: null as number | null, employeeCount: null as number | null, warehouseArea: null as number | null, warehouseCapacity: null as number | null, logisticsVehicleCount: null as number | null, representativeCustomers: "" });
const regions = ["浙江省", "江苏省", "上海市", "安徽省"];
const cityOptions: Record<string, string[]> = { "浙江省": ["杭州市", "宁波市", "绍兴市", "嘉兴市", "湖州市"], "江苏省": ["南京市", "苏州市"], "上海市": ["上海市"], "安徽省": ["合肥市"] };
const countyOptions: Record<string, string[]> = { "杭州市": ["西湖区", "上城区", "余杭区"], "宁波市": ["鄞州区", "海曙区"], "绍兴市": ["越城区", "柯桥区"], "嘉兴市": ["南湖区", "秀洲区"], "湖州市": ["吴兴区", "南浔区"], "南京市": ["玄武区", "鼓楼区"], "苏州市": ["姑苏区", "工业园区"], "上海市": ["黄浦区", "浦东新区"], "合肥市": ["蜀山区", "包河区"] };
const address = reactive({ registered: { province: "", city: "", county: "", detail: "" }, business: { province: "", city: "", county: "", detail: "" } });
function splitAddress(value: string) {
  const province = regions.find(item => value.startsWith(item)) || "";
  const rest = value.slice(province.length);
  const city = (cityOptions[province] || []).find(item => rest.startsWith(item)) || "";
  const restCity = rest.slice(city.length);
  const county = (countyOptions[city] || []).find(item => restCity.startsWith(item)) || "";
  return { province, city, county, detail: restCity.slice(county.length).trim() };
}
const joinAddress = (part: typeof address.registered) => [part.province, part.city === part.province ? "" : part.city, part.county, part.detail].filter(Boolean).join("");
const activeTab = ref("company");
const previewOpen = ref(false);
const previewItem = ref<Qualification | null>(null);
const brandStore = useBrandStore();
const brandSummary = computed(() => {
  const items = brandStore.data.qualifications.filter(item => item.supplierId === supplier.value?.id);
  const available = items.filter(item => ["有效", "即将到期"].includes(brandStore.qualificationState(item).label)).length;
  const pending = items.filter(item => item.status === "pending").length;
  return `有效 ${available} 项 · 待审核 ${pending} 项`;
});
const validQualifications = computed(() => supplier.value?.qualifications.filter(item => ["valid", "expiring"].includes(item.status) && item.validUntil >= new Date().toISOString().slice(0, 10)) || []);
watch(() => supplier.value?.id, () => { if (supplier.value) { Object.assign(form, { registeredCapital: null, employeeCount: null, warehouseArea: null, warehouseCapacity: null, logisticsVehicleCount: null, representativeCustomers: "", registerPostalCode: supplier.value.postalCode }, supplier.value); Object.assign(address.registered, splitAddress(supplier.value.registeredAddress)); Object.assign(address.business, splitAddress(supplier.value.businessAddress)); } }, { immediate: true });
function draftData() { return { ...form, registeredAddress: joinAddress(address.registered), businessAddress: joinAddress(address.business) }; }
function saveDraft() {
  if (!supplier.value || supplier.value.submissionStatus === "pending") return;
  store.updateSupplier(supplier.value.id, draftData());
  ElMessage.success("草稿已保存");
}
async function submit() {
  if (!supplier.value || supplier.value.submissionStatus === "pending") return;
  if (!form.name.trim()) { ElMessage.warning("请填写企业名称"); return; }
  if (!form.creditCode.trim() || !form.legalPerson.trim()) { ElMessage.warning("请填写统一社会信用代码和法定代表人"); return; }
  if (!address.registered.province || !address.registered.city || !address.registered.county || !address.registered.detail || !address.business.province || !address.business.city || !address.business.county || !address.business.detail) { ElMessage.warning("请完善注册地址和经营地址"); return; }
  try {
    await ElMessageBox.confirm("提交后，资料将进入采购审核流程。", "提交资料", { confirmButtonText: "确认提交", cancelButtonText: "继续编辑", type: "info" });
    store.updateSupplier(supplier.value.id, draftData());
    store.submitSupplier(supplier.value.id);
    ElMessage.success("资料已提交，等待采购审核");
  } catch { /* cancelled */ }
}
function previewFile(item: Qualification) { previewItem.value = item; previewOpen.value = true; }
</script>

<template>
  <div v-if="supplier">
    <PageHeading :eyebrow="editable ? 'SUPPLIER PROFILE / 我的资料' : 'SUPPLIER PROFILE / 档案详情'" :title="editable ? '我的资料' : supplier.name" :description="editable ? '查看并更新本企业资料。' : '供应商编码 ' + supplier.code + ' · ' + supplier.category">
      <el-button v-if="!editable" @click="router.back()"><el-icon><ArrowLeft /></el-icon> 返回</el-button>
      <template v-else><el-button :disabled="supplier.submissionStatus === 'pending'" @click="saveDraft">保存草稿</el-button><el-button type="primary" :disabled="supplier.submissionStatus === 'pending'" @click="submit"><el-icon><Check /></el-icon> 提交审核</el-button></template>
    </PageHeading>
    <el-alert v-if="supplier.submissionStatus === 'returned'" :title="'审核退回：' + supplier.reviewNote" type="warning" show-icon :closable="false" class="profile-alert" />
    <el-alert v-if="supplier.submissionStatus === 'pending'" title="资料已提交，等待采购审核。提交版本暂不可再次编辑。" type="info" show-icon :closable="false" class="profile-alert" />
    <section class="surface profile-main">
      <el-tabs v-model="activeTab" class="profile-tabs">
        <el-tab-pane label="基础信息" name="company">
          <div class="tab-content">
            <h3 class="section-title">供应商基本信息</h3>
            <el-form label-position="top" class="form-grid">
              <el-form-item label="供应商名称"><el-input v-model="form.name" disabled /></el-form-item>
              <el-form-item label="供应商编码"><el-input :model-value="supplier.code" disabled /></el-form-item>
              <el-form-item label="统一社会信用代码 / 税号" required><el-input v-model="form.creditCode" :disabled="!editable || supplier.submissionStatus === 'pending'" /></el-form-item>
              <el-form-item label="法定代表人" required><el-input v-model="form.legalPerson" :disabled="!editable || supplier.submissionStatus === 'pending'" /></el-form-item>
              <el-form-item label="供应商类别"><el-radio-group v-model="form.category" :disabled="!editable || supplier.submissionStatus === 'pending'"><el-radio value="食品">食品</el-radio><el-radio value="非食品">非食品</el-radio></el-radio-group></el-form-item>
              <el-form-item label="供应链角色"><el-checkbox-group v-model="form.supplierRoles" :disabled="!editable || supplier.submissionStatus === 'pending'"><el-checkbox label="食品供应商" value="食品供应商" /><el-checkbox label="百货供应商" value="百货供应商" /><el-checkbox label="服务供应商" value="服务供应商" /></el-checkbox-group></el-form-item>
            </el-form>
            <h3 class="section-title section-space">经营规模</h3>
            <el-form label-position="top" class="form-grid">
              <el-form-item label="注册资本（万元）"><el-input-number v-model="form.registeredCapital" :min="0" :precision="2" controls-position="right" :disabled="!editable || supplier.submissionStatus === 'pending'" class="number-field" /></el-form-item>
              <el-form-item label="员工总数"><el-input-number v-model="form.employeeCount" :min="0" :precision="0" controls-position="right" :disabled="!editable || supplier.submissionStatus === 'pending'" class="number-field" /></el-form-item>
              <el-form-item label="仓库面积（㎡）"><el-input-number v-model="form.warehouseArea" :min="0" :precision="2" controls-position="right" :disabled="!editable || supplier.submissionStatus === 'pending'" class="number-field" /></el-form-item>
              <el-form-item label="仓库库容（m³）"><el-input-number v-model="form.warehouseCapacity" :min="0" :precision="2" controls-position="right" :disabled="!editable || supplier.submissionStatus === 'pending'" class="number-field" /></el-form-item>
              <el-form-item label="物流车辆"><el-input-number v-model="form.logisticsVehicleCount" :min="0" :precision="0" controls-position="right" :disabled="!editable || supplier.submissionStatus === 'pending'" class="number-field" /></el-form-item>
              <el-form-item class="span-two" label="代表客户"><el-input v-model="form.representativeCustomers" type="textarea" :rows="3" :disabled="!editable || supplier.submissionStatus === 'pending'" placeholder="请描述代表客户" /></el-form-item>
            </el-form>
            <h3 class="section-title section-space">经营地址</h3>
            <div class="address-label"><span class="required-star">*</span> 注册地址</div>
            <div class="address-grid">
              <el-select v-model="address.registered.province" placeholder="省" :disabled="!editable || supplier.submissionStatus === 'pending'" @change="address.registered.city = ''; address.registered.county = ''"><el-option v-for="item in regions" :key="item" :label="item" :value="item" /></el-select>
              <el-select v-model="address.registered.city" placeholder="市" :disabled="!editable || supplier.submissionStatus === 'pending'" @change="address.registered.county = ''"><el-option v-for="item in cityOptions[address.registered.province] || []" :key="item" :label="item" :value="item" /></el-select>
              <el-select v-model="address.registered.county" placeholder="区县" :disabled="!editable || supplier.submissionStatus === 'pending'"><el-option v-for="item in countyOptions[address.registered.city] || []" :key="item" :label="item" :value="item" /></el-select>
              <el-input v-model="address.registered.detail" placeholder="详细地址" :disabled="!editable || supplier.submissionStatus === 'pending'" />
              <el-input v-model="form.registerPostalCode" placeholder="邮政编码" maxlength="6" :disabled="!editable || supplier.submissionStatus === 'pending'" />
            </div>
            <div class="address-label"><span class="required-star">*</span> 经营地址</div>
            <div class="address-grid">
              <el-select v-model="address.business.province" placeholder="省" :disabled="!editable || supplier.submissionStatus === 'pending'" @change="address.business.city = ''; address.business.county = ''"><el-option v-for="item in regions" :key="item" :label="item" :value="item" /></el-select>
              <el-select v-model="address.business.city" placeholder="市" :disabled="!editable || supplier.submissionStatus === 'pending'" @change="address.business.county = ''"><el-option v-for="item in cityOptions[address.business.province] || []" :key="item" :label="item" :value="item" /></el-select>
              <el-select v-model="address.business.county" placeholder="区县" :disabled="!editable || supplier.submissionStatus === 'pending'"><el-option v-for="item in countyOptions[address.business.city] || []" :key="item" :label="item" :value="item" /></el-select>
              <el-input v-model="address.business.detail" placeholder="详细地址" :disabled="!editable || supplier.submissionStatus === 'pending'" />
              <el-input v-model="form.postalCode" placeholder="邮政编码" maxlength="6" :disabled="!editable || supplier.submissionStatus === 'pending'" />
            </div>
            <h3 class="section-title section-space">结算联系信息</h3>
            <el-form label-position="top" class="form-grid">
              <el-form-item label="企业联系电话"><el-input v-model="form.phone" :disabled="!editable || supplier.submissionStatus === 'pending'" /></el-form-item>
              <el-form-item label="企业邮箱"><el-input v-model="form.email" :disabled="!editable || supplier.submissionStatus === 'pending'" /></el-form-item>
              <el-form-item label="开户银行"><el-input v-model="form.bankName" :disabled="!editable || supplier.submissionStatus === 'pending'" /></el-form-item>
              <el-form-item label="银行账号"><el-input v-model="form.bankAccount" :disabled="!editable || supplier.submissionStatus === 'pending'" /></el-form-item>
            </el-form>
          </div>
        </el-tab-pane>
        <el-tab-pane :label="'联系人 (' + supplier.contacts.length + ')'" name="contacts">
          <div class="tab-content"><div class="tab-toolbar"><h3 class="section-title">联系人</h3><el-button v-if="editable" type="primary" plain @click="router.push('/my/contacts')">维护联系人</el-button></div>
            <el-table :data="supplier.contacts" empty-text="暂无联系人"><el-table-column prop="name" label="姓名" min-width="100" /><el-table-column prop="department" label="部门" min-width="100" /><el-table-column prop="position" label="职务" min-width="100" /><el-table-column prop="mobile" label="手机号码" min-width="130" /><el-table-column prop="email" label="电子邮箱" min-width="180" /><el-table-column label="类型" width="110"><template #default="{ row }"><el-tag v-if="row.primary" size="small" type="primary" effect="plain">主要联系人</el-tag><span v-else class="muted">普通</span></template></el-table-column></el-table>
          </div>
        </el-tab-pane>
        <el-tab-pane label="证照" name="qualifications">
          <div class="tab-content"><div class="tab-toolbar"><h3 class="section-title">当前有效证照</h3><el-button v-if="editable" type="primary" plain @click="router.push('/qualifications')">维护证照</el-button></div>
            <div v-for="q in validQualifications" :key="q.id" class="mini-qualification"><span class="document-icon"><el-icon><Document /></el-icon></span><div><strong>{{ q.type }}</strong><small>证照编号 {{ q.number }} · 有效期至 {{ q.validUntil }} · <el-link type="primary" :underline="true" title="点击查看附件" @click="previewFile(q)">{{ q.fileName }}</el-link></small></div><StatusPill :value="q.status" /></div><el-empty v-if="!validQualifications.length" description="暂无有效证照" />
          </div>
        </el-tab-pane>
        <el-tab-pane label="品牌" name="brands" lazy>
          <div class="tab-content"><div class="tab-toolbar"><div><h3 class="section-title">品牌</h3><p>{{ brandSummary }}</p></div><el-button v-if="editable" type="primary" plain @click="router.push('/brand-qualifications')">维护品牌</el-button></div><BrandQualificationsPanel mode="profile" :supplier-id="supplier.id" /></div>
        </el-tab-pane>
      </el-tabs>
    </section>
    <el-dialog v-model="previewOpen" :title="previewItem?.fileName || '附件预览'" width="min(760px, 95vw)">
      <template v-if="previewItem?.fileData"><img v-if="previewItem.fileData.startsWith('data:image/')" :src="previewItem.fileData" :alt="previewItem.fileName" class="preview-image" /><iframe v-else :src="previewItem.fileData" :title="previewItem.fileName" class="preview-frame" /></template>
      <el-empty v-else description="演示数据仅包含附件名称，暂无文件内容可预览" />
    </el-dialog>
  </div>
  <el-empty v-else description="未找到供应商档案"><el-button type="primary" @click="router.push('/suppliers')">返回名录</el-button></el-empty>
</template>

<style scoped>
.profile-alert { margin: 18px 0; }
.profile-main { margin-top: 18px; }
.profile-tabs :deep(.el-tabs__header) { margin: 0; padding: 0 23px; }
.profile-tabs :deep(.el-tabs__nav-wrap::after) { height: 1px; background: #edf0f4; }
.profile-tabs :deep(.el-tabs__item) { height: 53px; color: #7d8da0; font-size: 12px; }
.profile-tabs :deep(.el-tabs__item.is-active) { color: #2a77c5; font-weight: 650; }
.tab-content { min-height: 330px; padding: 25px 27px 30px; }
.section-space { margin-top: 25px; }
.number-field { width: 100%; }
.address-grid { display: grid; grid-template-columns: 115px 115px 115px minmax(120px, 1fr) 125px; gap: 8px; align-items: center; padding: 0 12px; }
.address-grid :deep(.el-select), .address-grid :deep(.el-input) { min-width: 0; }
.address-label { margin: 14px 12px 8px; color: #556b7f; font-size: 12px; }
.required-star { color: #e45a5a; }
.tab-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 17px; }
.tab-toolbar .section-title { margin-bottom: 0; }
.tab-toolbar p { margin: 4px 0 0; color: #8a99aa; font-size: 12px; }
.mini-qualification { display: flex; gap: 12px; align-items: center; padding: 14px 0; border-bottom: 1px solid #f0f2f5; }
.mini-qualification .document-icon { display: grid; place-items: center; width: 33px; height: 33px; border-radius: 7px; color: #377cc6; background: #eaf3fd; }
.mini-qualification div { flex: 1; display: flex; flex-direction: column; gap: 4px; }
.mini-qualification strong { color: #3c5168; font-size: 12px; }
.mini-qualification small { color: #9aa8b7; font-size: 10px; }
.preview-image { display: block; max-width: 100%; max-height: 70vh; margin: auto; }
.preview-frame { width: 100%; height: 65vh; border: 0; }
@media (max-width: 900px) { .address-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }.address-grid > :nth-child(4) { grid-column: span 2; } }
@media (max-width: 600px) { .address-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }.address-grid > :nth-child(4) { grid-column: span 2; }.tab-content { padding: 21px 16px; } }
</style>
