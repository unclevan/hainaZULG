<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import type { UploadFile } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import ProductRequestsPanel from "@/shared/ProductRequestsPanel.vue";
import ProductImagesField from "@/shared/ProductImagesField.vue";
import { clearDraft, readDraft, writeDraft } from "@/domain/drafts";
import { useDemoStore } from "@/domain/store";
import { useBrandStore } from "@/domain/brands";
import { useCategoryStore } from "@/domain/categories";
import { portal } from "@/shared/portal";
import { productStatuses, useProductStore, type Product, type ProductStatus, type QualityReport, type SupplierOffer } from "@/domain/products";

const demo = useDemoStore();
const brands = useBrandStore();
const categories = useCategoryStore();
const catalog = useProductStore();
const isScc = portal === "scc";
const keyword = ref("");
const supplierId = ref(isScc ? demo.activeSupplierId : "");
const status = ref<string[]>([]);
const brandId = ref("");
const categoryId = ref("");
const page = ref(1);
const size = ref(10);
const selected = ref<Product>();
const detailOpen = ref(false);
const detailTab = ref("base");
const editOpen = ref(false);
const editForm = ref<Product>();
const barcodeText = ref("");
const editingId = ref("");
const productDraftKey = () => `haina-draft-psi-product-${editingId.value || "new"}`;
let resettingProductDraft = false;
const offerOpen = ref(false);
const offerForm = ref<SupplierOffer[]>([]);
const reportOpen = ref(false);
const reportSupplier = ref("");
const reportNumber = ref("");
const reportDate = ref("");
const reportNote = ref("");
const reportFile = ref<File>();
const reportSort = ref<"new" | "expiry">("new");
const allCategories = computed(() => categories.categories());
const leafCategories = computed(() => allCategories.value.filter(row => row.level === "tc"));
const brandOptions = computed(() => brands.data.brands.filter(row => row.active));
const selectedCurrent = computed(() => catalog.products.find(row => row.id === selected.value?.id));
const familySkus = computed(() => selectedCurrent.value ? catalog.products.filter(row => (row.spuId || row.id) === (selectedCurrent.value!.spuId || selectedCurrent.value!.id) && (!isScc || row.offers.some(offer => offer.supplierId === demo.activeSupplierId))) : []);
const supplierName = (id: string) => demo.getSupplier(id)?.name || "未关联供应商";
const brandName = (row: Product) => row.brandId ? brands.brandName(row.brandId) : row.legacyBrand ? `${row.legacyBrand}（待映射）` : "待关联品牌";
const categoryName = (row: Product) => categories.path(row.categoryId) || "待关联分类";
const categoryMatches = (row: Product, id: string) => !id || categories.ancestorIds(row.categoryId).includes(id);
const filtered = computed(() => catalog.products.filter(row => {
  const q = keyword.value.trim().toLowerCase();
  return (!isScc || row.offers.some(item => item.supplierId === demo.activeSupplierId))
    && (!supplierId.value || row.offers.some(item => item.supplierId === supplierId.value))
    && (!status.value.length || status.value.includes(row.status))
    && (!brandId.value || row.brandId === brandId.value)
    && categoryMatches(row, categoryId.value)
    && (!q || [row.code, row.name, row.receiptName, ...row.barcodes, brandName(row)].some(value => value.toLowerCase().includes(q)));
}));
const visible = computed(() => filtered.value.slice((page.value - 1) * size.value, page.value * size.value));
const priceText = (row: Product) => {
  const currentSupplier = isScc ? demo.activeSupplierId : supplierId.value;
  const offers = currentSupplier ? row.offers.filter(item => item.supplierId === currentSupplier) : row.offers;
  return offers.length === 1 ? `¥${offers[0].price.toFixed(4)}` : offers.length > 1 ? `${offers.length} 个供货价` : "—";
};
const statusType = (value: ProductStatus) => value === "正常商品" ? "success" : value === "新商品" ? "primary" : value.includes("暂停") || value === "观察商品" ? "warning" : "info";
const categoryOptions = computed(() => allCategories.value.map(row => ({ label: `${row.code} ${categories.path(row.id)}`, value: row.id, disabled: !categories.isSelectable(row.id) })));
const reportRows = computed(() => [...(selectedCurrent.value?.reports || [])].filter(row => !isScc || row.supplierId === demo.activeSupplierId).sort((a, b) => reportSort.value === "new" ? b.uploadedAt.localeCompare(a.uploadedAt) : a.validUntil.localeCompare(b.validUntil)));
function resetFilters() { keyword.value = ""; supplierId.value = isScc ? demo.activeSupplierId : ""; status.value = []; brandId.value = ""; categoryId.value = ""; page.value = 1; }
function openDetail(row: Product, tab = "base") { selected.value = row; detailTab.value = tab; detailOpen.value = true; }
function newProduct(): Product { return { id: crypto.randomUUID(), code: "", name: "", receiptName: "", specification: "", unit: "", origin: "", taxRate: 13, brandId: "", legacyBrand: "", categoryId: "", barcodes: [], images: [], status: "新商品", purchaseEnabled: true, saleEnabled: true, offers: [], reports: [], updatedAt: "", packageBaseCode: "", unitsPerPackage: 1 }; }
function edit(row?: Product) {
  editingId.value = row?.id || "";
  const draft = readDraft<{ form: Product; barcodeText: string }>(productDraftKey());
  editForm.value = draft?.form ? structuredClone(draft.form) : row ? structuredClone(row) : newProduct();
  editForm.value.images ||= [];
  barcodeText.value = draft?.barcodeText ?? editForm.value.barcodes.join("\n");
  editOpen.value = true;
}
function clearProductDraft() {
  clearDraft(productDraftKey());
  resettingProductDraft = true;
  const row = catalog.products.find(item => item.id === editingId.value);
  editForm.value = row ? structuredClone(row) : newProduct();
  barcodeText.value = editForm.value.barcodes.join("\n");
  resettingProductDraft = false;
}
watch([editForm, barcodeText], () => {
  if (editOpen.value && !resettingProductDraft && editForm.value) writeDraft(productDraftKey(), { form: editForm.value, barcodeText: barcodeText.value });
}, { deep: true, flush: "sync" });
function selectPackageBase(code: string) { if (!editForm.value) return; editForm.value.unitsPerPackage = code ? 2 : 1; const base = catalog.products.find(row => row.code === code); if (base) { editForm.value.brandId = base.brandId; editForm.value.categoryId = base.categoryId; } }
function saveProduct() {
  if (!editForm.value) return;
  try {
    if (!brands.data.brands.some(item => item.id === editForm.value!.brandId && item.active)) throw new Error("请选择已启用的品牌档案");
    if (!categories.isSelectable(editForm.value.categoryId)) throw new Error("请选择已启用的商品分类");
    editForm.value.barcodes = barcodeText.value.split(/[\s,，;；]+/).filter(Boolean);
    catalog.save(editForm.value); editOpen.value = false; clearDraft(productDraftKey()); ElMessage.success("商品档案已保存");
  } catch (error) { ElMessage.warning((error as Error).message); }
}
function openOffers(row: Product) { selected.value = row; offerForm.value = structuredClone(row.offers); offerOpen.value = true; }
function addOffer() { offerForm.value.push({ id: crypto.randomUUID(), supplierId: "", supplierCode: "", price: 0, orderUnit: selected.value?.unit || "", unitsPerOrder: 1, minOrder: 1, deliveryDays: 2, preferred: offerForm.value.length === 0 }); }
function saveOffers() {
  if (!selected.value) return;
  if (offerForm.value.some(item => !item.supplierId || !item.orderUnit || item.price < 0 || item.unitsPerOrder <= 0 || item.minOrder <= 0)) { ElMessage.warning("请完整填写供应商、供货价和订货单位"); return; }
  if (new Set(offerForm.value.map(item => item.supplierId)).size !== offerForm.value.length) { ElMessage.warning("同一供应商只能保留一条供货关系"); return; }
  if (offerForm.value.filter(item => item.preferred).length > 1) { ElMessage.warning("只能设置一个首选供应商"); return; }
  catalog.updateOffers(selected.value.id, offerForm.value); offerOpen.value = false; ElMessage.success("供货关系已保存");
}
function openReports(row: Product) { selected.value = row; reportSupplier.value = isScc ? demo.activeSupplierId : supplierId.value && row.offers.some(item => item.supplierId === supplierId.value) ? supplierId.value : row.offers[0]?.supplierId || ""; reportNumber.value = ""; reportDate.value = ""; reportNote.value = ""; reportFile.value = undefined; reportOpen.value = true; }
function onFile(file: UploadFile) { const raw = file.raw; if (!raw) return; if (raw.size > 1024 * 1024) { ElMessage.warning("演示附件请小于 1 MB"); return; } reportFile.value = raw; }
async function saveReport() {
  if (!selected.value || !reportSupplier.value || !reportNumber.value.trim() || !reportDate.value || !reportFile.value) { ElMessage.warning("请填写供应商、报告编号、有效期并上传文件"); return; }
  if (isScc && reportSupplier.value !== demo.activeSupplierId) { ElMessage.warning("只能为当前供应商上传报告"); return; }
  const file = reportFile.value;
  const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(file); });
  const report: QualityReport = { id: crypto.randomUUID(), supplierId: reportSupplier.value, number: reportNumber.value.trim(), validUntil: reportDate.value, note: reportNote.value.trim(), fileName: file.name, fileData: data, uploadedAt: new Date().toLocaleString("sv-SE", { timeZone: "Asia/Shanghai" }) };
  catalog.addReport(selected.value.id, report); reportFile.value = undefined; ElMessage.success("质检报告已添加到演示数据");
}
function viewReport(row: QualityReport) { if (row.fileData) window.open(row.fileData, "_blank"); else ElMessage.info("该条是演示历史记录，没有实际附件"); }
function csvEscape(value: unknown) { return `"${String(value ?? "").replaceAll('"', '""')}"`; }
function exportCsv() {
  const header = ["商品编码", "商品条码", "商品名称", "规格", "品牌", "商品分类", "产地", "包装单位", "供货价格", "进项税率", "商品状态"];
  const lines = [header, ...filtered.value.map(row => [row.code, row.barcodes[0] || "", row.name, row.specification, brandName(row), categoryName(row), row.origin, row.unit, priceText(row), `${row.taxRate}%`, row.status])];
  const blob = new Blob(["\ufeff" + lines.map(line => line.map(csvEscape).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob); const link = document.createElement("a"); link.href = url; link.download = "商品资料查询.csv"; link.click(); URL.revokeObjectURL(url);
}
async function removeOffer(index: number) { try { await ElMessageBox.confirm("确认移除这条供货关系？", "移除供货关系", { type: "warning" }); offerForm.value.splice(index, 1); } catch { /* cancelled */ } }
</script>

<template>
  <div>
    <PageHeading :eyebrow="isScc ? '资料查询 / PRODUCT CATALOG' : '商品管理 / PRODUCT CATALOG'" :title="isScc ? '商品资料查询' : '商品信息管理'" :description="isScc ? '查询本企业供货商品、申请新增商品并上传质检报告。' : '维护商品主档、供货关系，并审核供应商提交的商品申请。'">
      <el-button v-if="!isScc" type="primary" @click="edit()">新增商品</el-button>
    </PageHeading>
    <ProductRequestsPanel :mode="isScc ? 'supplier' : 'review'" />
    <div class="surface">
      <div class="toolbar product-toolbar">
        <el-select v-model="supplierId" :clearable="!isScc" :disabled="isScc" filterable placeholder="全部供应商" @change="page = 1"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select>
        <el-select v-model="status" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部商品状态" @change="page = 1"><el-option v-for="item in productStatuses" :key="item" :label="item" :value="item" /></el-select>
        <el-select v-if="!isScc" v-model="brandId" clearable filterable placeholder="全部品牌" @change="page = 1"><el-option v-for="item in brandOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select>
        <el-select v-if="!isScc" v-model="categoryId" clearable filterable placeholder="全部分类" @change="page = 1"><el-option v-for="item in categoryOptions" :key="item.value" :label="item.label" :value="item.value" :disabled="item.disabled" /></el-select>
        <el-input v-model="keyword" clearable placeholder="商品编码／条码／名称" @keyup.enter="page = 1" @clear="page = 1" />
        <el-button type="primary" @click="page = 1">查询</el-button><el-button @click="resetFilters">清空</el-button><el-button type="success" plain @click="exportCsv">导出 CSV</el-button>
      </div>
      <div class="catalog-note">当前为演示商品样例。旧系统商品明细尚未导入；“待映射”品牌需关联已建立的品牌档案。</div>
      <div class="table-wrap">
        <el-table :data="visible" row-key="id" empty-text="没有符合条件的商品" table-layout="auto">
          <el-table-column label="商品编码" width="138"><template #default="{ row }"><a class="text-link code-text" @click="openDetail(row)">{{ row.code }}</a></template></el-table-column>
          <el-table-column label="商品条码" width="145"><template #default="{ row }"><span class="code-text">{{ row.barcodes[0] || '—' }}</span><span v-if="row.barcodes.length > 1" class="muted"> +{{ row.barcodes.length - 1 }}</span></template></el-table-column>
          <el-table-column prop="name" label="商品名称" min-width="210" show-overflow-tooltip />
          <el-table-column prop="specification" label="规格" min-width="90" />
          <el-table-column label="品牌" min-width="130"><template #default="{ row }">{{ brandName(row) }}</template></el-table-column>
          <el-table-column label="分类" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ categoryName(row) }}</template></el-table-column>
          <el-table-column prop="origin" label="产地" min-width="90" />
          <el-table-column prop="unit" label="包装单位" width="95" />
          <el-table-column label="供货价格" width="115" align="right"><template #default="{ row }">{{ priceText(row) }}</template></el-table-column>
          <el-table-column label="进项税率" width="90" align="right"><template #default="{ row }">{{ row.taxRate.toFixed(2) }}%</template></el-table-column>
          <el-table-column label="商品状态" width="112"><template #default="{ row }"><el-tag :type="statusType(row.status)" effect="light">{{ row.status }}</el-tag></template></el-table-column>
          <el-table-column label="操作" :width="isScc ? 135 : 190" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="openDetail(row)">详情</el-button><el-button v-if="!isScc" link type="primary" @click="edit(row)">编辑</el-button><el-button link type="success" @click="openReports(row)">质检报告</el-button></template></el-table-column>
        </el-table>
      </div>
      <div class="table-footer"><span>共 {{ filtered.length }} 条商品样例</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="filtered.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </div>

    <el-drawer v-model="detailOpen" :title="selectedCurrent?.name || '商品详情'" size="min(760px, 100vw)">
      <template v-if="selectedCurrent"><div class="detail-head"><span class="code-text">{{ selectedCurrent.code }}</span><el-tag :type="statusType(selectedCurrent.status)">{{ selectedCurrent.status }}</el-tag><span class="toolbar-spacer" /><el-button v-if="!isScc" type="primary" plain @click="edit(selectedCurrent)">编辑商品</el-button></div>
        <el-tabs v-model="detailTab">
          <el-tab-pane label="基础信息" name="base"><el-descriptions :column="2" border><el-descriptions-item label="商品名称">{{ selectedCurrent.name }}</el-descriptions-item><el-descriptions-item label="票据名称">{{ selectedCurrent.receiptName || '—' }}</el-descriptions-item><el-descriptions-item label="品牌">{{ brandName(selectedCurrent) }}</el-descriptions-item><el-descriptions-item label="分类">{{ categoryName(selectedCurrent) }}</el-descriptions-item><el-descriptions-item label="规格">{{ selectedCurrent.specification || '—' }}</el-descriptions-item><el-descriptions-item label="销售单位">{{ selectedCurrent.unit }}</el-descriptions-item><el-descriptions-item label="包装关系" :span="2">{{ selectedCurrent.packageBaseCode ? `1 ${selectedCurrent.unit} = ${selectedCurrent.unitsPerPackage} ${catalog.products.find(item => item.code === selectedCurrent?.packageBaseCode)?.unit || '单件'}（基础 SKU ${selectedCurrent.packageBaseCode}）` : '基础销售 SKU' }}</el-descriptions-item><el-descriptions-item label="产地">{{ selectedCurrent.origin || '—' }}</el-descriptions-item><el-descriptions-item label="进项税率">{{ selectedCurrent.taxRate.toFixed(2) }}%</el-descriptions-item><el-descriptions-item label="允许订货">{{ selectedCurrent.purchaseEnabled ? '是' : '否' }}</el-descriptions-item><el-descriptions-item label="允许销售">{{ selectedCurrent.saleEnabled ? '是' : '否' }}</el-descriptions-item></el-descriptions></el-tab-pane>
          <el-tab-pane :label="`商品图片 (${selectedCurrent.images.length})`" name="images"><div v-if="selectedCurrent.images.length" class="product-gallery"><div v-for="(item, index) in selectedCurrent.images" :key="item.id" class="gallery-item"><el-image :src="item.dataUrl" :preview-src-list="selectedCurrent.images.map(image => image.dataUrl)" :initial-index="index" fit="cover" /><span v-if="index === 0" class="gallery-main">主图</span></div></div><el-empty v-else description="尚未上传商品图片" /></el-tab-pane><el-tab-pane label="商品条码" name="barcode"><el-table :data="selectedCurrent.barcodes.map((code, index) => ({ code, kind: index === 0 ? '主条码' : '辅助条码' }))"><el-table-column prop="code" label="条码" /><el-table-column prop="kind" label="类型" /></el-table><el-empty v-if="!selectedCurrent.barcodes.length" description="尚未添加条码" /></el-tab-pane>
          <el-tab-pane :label="`包装规格 (${familySkus.length})`" name="package"><div class="info-note" style="margin-bottom:12px">同一 SPU 下，盒、箱等不同可售包装各自建 SKU、条码、售价和库存。拆箱须走库存转换单。</div><el-table :data="familySkus"><el-table-column prop="code" label="商品编码" width="130" /><el-table-column prop="name" label="商品名称" min-width="170" /><el-table-column label="主条码" width="145"><template #default="{ row }">{{ row.barcodes[0] || '—' }}</template></el-table-column><el-table-column prop="unit" label="销售单位" width="90" /><el-table-column label="与单件换算" width="145"><template #default="{ row }">{{ row.packageBaseCode ? `1 ${row.unit} = ${row.unitsPerPackage} ${catalog.products.find(item => item.code === row.packageBaseCode)?.unit || '单件'}` : '基础销售 SKU' }}</template></el-table-column></el-table></el-tab-pane>
          <el-tab-pane :label="`供应商供货 (${isScc ? selectedCurrent.offers.filter(item => item.supplierId === demo.activeSupplierId).length : selectedCurrent.offers.length})`" name="offers"><div v-if="!isScc" class="tab-actions"><el-button type="primary" @click="openOffers(selectedCurrent)">管理供货关系</el-button></div><el-table :data="isScc ? selectedCurrent.offers.filter(item => item.supplierId === demo.activeSupplierId) : selectedCurrent.offers"><el-table-column label="供应商" min-width="190"><template #default="{ row }">{{ supplierName(row.supplierId) }}</template></el-table-column><el-table-column prop="supplierCode" label="供应商商品编码" min-width="140" /><el-table-column label="供货价" width="110"><template #default="{ row }">¥{{ row.price.toFixed(4) }}</template></el-table-column><el-table-column label="订货单位" width="100"><template #default="{ row }">{{ row.orderUnit }} × {{ row.unitsPerOrder }}</template></el-table-column><el-table-column prop="minOrder" label="起订量" width="80" /><el-table-column prop="deliveryDays" label="配送天数" width="90" /></el-table></el-tab-pane>
          <el-tab-pane :label="`质检报告 (${reportRows.length})`" name="reports"><div class="tab-actions"><el-button type="success" @click="openReports(selectedCurrent)">上传质检报告</el-button></div><el-table :data="reportRows"><el-table-column prop="number" label="报告编号" /><el-table-column label="供应商"><template #default="{ row }">{{ supplierName(row.supplierId) }}</template></el-table-column><el-table-column prop="validUntil" label="有效期" /><el-table-column prop="uploadedAt" label="上传时间" /></el-table></el-tab-pane>
        </el-tabs>
      </template>
    </el-drawer>

    <el-drawer v-model="editOpen" :title="editingId ? '编辑商品' : '新增商品'" size="min(760px, 100vw)">
      <div class="info-note" style="margin-bottom:16px">填写内容自动保存为本地草稿；关闭或刷新后可继续。点击“清空草稿”可恢复初始内容。</div>
      <el-form v-if="editForm" label-width="110px"><div class="form-grid">
        <el-form-item label="商品编码" required><el-input v-model="editForm.code" maxlength="13" placeholder="10—13 位数字" /></el-form-item>
        <el-form-item label="商品名称" required><el-input v-model="editForm.name" maxlength="100" /></el-form-item>
        <el-form-item label="票据名称"><el-input v-model="editForm.receiptName" maxlength="80" /></el-form-item>
        <el-form-item label="规格"><el-input v-model="editForm.specification" placeholder="如 120g 、250ml×12盒" /></el-form-item>
        <el-form-item label="品牌档案" required><el-select v-model="editForm.brandId" filterable placeholder="选择已启用品牌" style="width:100%"><el-option v-for="item in brandOptions" :key="item.id" :label="item.name" :value="item.id" /></el-select><small v-if="editForm.legacyBrand && !editForm.brandId" class="muted">旧品牌：{{ editForm.legacyBrand }}，请先在品牌档案建立或匹配。</small></el-form-item>
        <el-form-item label="商品分类" required><el-select v-model="editForm.categoryId" filterable placeholder="选择四级分类" style="width:100%"><el-option v-for="item in categoryOptions.filter(option => leafCategories.some(category => category.id === option.value))" :key="item.value" :label="item.label" :value="item.value" :disabled="item.disabled" /></el-select></el-form-item>
        <el-form-item label="销售单位" required><el-input v-model="editForm.unit" placeholder="盒、箱、袋等" /></el-form-item>
        <el-form-item label="包装规格关系"><el-select v-model="editForm.packageBaseCode" clearable filterable placeholder="基础销售 SKU；如为整箱，请选择单件 SKU" style="width:100%" @change="selectPackageBase"><el-option v-for="item in catalog.products.filter(item => item.id !== editForm?.id && !item.packageBaseCode)" :key="item.id" :label="`${item.code} · ${item.name}（${item.unit}）`" :value="item.code" /></el-select></el-form-item>
        <el-form-item v-if="editForm.packageBaseCode" label="每包装包含单件数" required><el-input-number v-model="editForm.unitsPerPackage" :min="2" :precision="0" style="width:100%" /></el-form-item>
        <el-form-item label="产地"><el-input v-model="editForm.origin" /></el-form-item>
        <el-form-item label="进项税率"><el-input-number v-model="editForm.taxRate" :min="0" :max="100" :precision="2" style="width:100%" /></el-form-item>
        <el-form-item label="商品状态"><el-select v-model="editForm.status" style="width:100%"><el-option v-for="item in productStatuses" :key="item" :label="item" :value="item" /></el-select></el-form-item>
        <el-form-item label="允许订货"><el-switch v-model="editForm.purchaseEnabled" /></el-form-item><el-form-item label="允许销售"><el-switch v-model="editForm.saleEnabled" /></el-form-item>
        <el-form-item label="条码" class="span-two"><el-input v-model="barcodeText" type="textarea" :rows="3" placeholder="每行一个条码；第一行作为主条码" /></el-form-item>
        <el-form-item label="商品图片" class="span-two"><ProductImagesField v-model="editForm.images" /></el-form-item>
      </div></el-form>
      <template #footer><div class="draft-drawer-footer"><el-button @click="clearProductDraft">清空草稿</el-button><el-button type="primary" @click="saveProduct">保存商品</el-button></div></template>
    </el-drawer>

    <el-dialog v-model="offerOpen" :title="`供货关系 · ${selected?.name || ''}`" width="min(960px, 98vw)" :close-on-click-modal="false">
      <div class="tab-actions"><el-button type="primary" @click="addOffer">添加供应商</el-button></div>
      <div v-for="(item, index) in offerForm" :key="item.id" class="offer-card"><div class="offer-fields"><label>供应商<el-select v-model="item.supplierId" filterable placeholder="选择供应商"><el-option v-for="supplier in demo.suppliers" :key="supplier.id" :label="supplier.name" :value="supplier.id" /></el-select></label><label>供应商商品编码<el-input v-model="item.supplierCode" placeholder="供应商商品编码" /></label><label>供货价（元）<el-input-number v-model="item.price" :min="0" :precision="4" :step="0.1" /></label><label>订货单位<el-input v-model="item.orderUnit" placeholder="订货单位" /></label><label>每订货单位数量<el-input-number v-model="item.unitsPerOrder" :min="0.01" :precision="2" /></label><label>起订量<el-input-number v-model="item.minOrder" :min="0.01" :precision="2" /></label><label>配送天数<el-input-number v-model="item.deliveryDays" :min="0" :max="365" /></label><el-checkbox v-model="item.preferred">首选供应商</el-checkbox></div><el-button link type="danger" @click="removeOffer(index)">移除</el-button></div>
      <div v-if="!offerForm.length" class="info-note">尚无供货关系，点击“添加供应商”。</div>
      <template #footer><el-button @click="offerOpen = false">取消</el-button><el-button type="primary" @click="saveOffers">保存供货关系</el-button></template>
    </el-dialog>

    <el-dialog v-model="reportOpen" :title="`商品质检报告上传 · ${selected?.name || ''}`" width="min(1020px, 98vw)" :close-on-click-modal="false">
      <div class="report-layout"><div class="report-form"><el-upload drag action="#" :auto-upload="false" :show-file-list="false" accept=".pdf,.png,.jpg,.jpeg" :on-change="onFile"><div class="upload-symbol">☁</div><div>{{ reportFile?.name || '点击上传，或将文件拖拽到此处' }}</div><small>PDF / 图片，演示附件小于 1 MB</small></el-upload>
        <el-select v-model="reportSupplier" :disabled="isScc" placeholder="选择供货供应商" style="width:100%"><el-option v-for="item in selectedCurrent?.offers || []" :key="item.supplierId" :label="supplierName(item.supplierId)" :value="item.supplierId" /></el-select>
        <el-input v-model="reportNumber" placeholder="质检报告编号" /><el-date-picker v-model="reportDate" type="date" value-format="YYYY-MM-DD" placeholder="质检报告有效期" style="width:100%" /><el-input v-model="reportNote" placeholder="备注 / 说明" />
        <div class="report-buttons"><el-button type="primary" @click="saveReport">提交</el-button><el-button @click="reportOpen = false">取消</el-button></div>
      </div><div class="report-history"><div class="history-title"><div><h3>历史上传记录</h3><p>点击报告编号查看已上传文件</p></div><el-select v-model="reportSort" style="width:130px"><el-option label="按上传时间" value="new" /><el-option label="按有效期" value="expiry" /></el-select></div><el-table :data="reportRows" border empty-text="暂无历史上传记录"><el-table-column label="质检报告编号" min-width="140"><template #default="{ row }"><a class="text-link" @click="viewReport(row)">{{ row.number }}</a></template></el-table-column><el-table-column label="供应商" min-width="140"><template #default="{ row }">{{ supplierName(row.supplierId) }}</template></el-table-column><el-table-column prop="note" label="备注 / 说明" min-width="130" /><el-table-column prop="validUntil" label="有效期" width="115" /><el-table-column prop="uploadedAt" label="上传时间" width="150" /></el-table></div></div>
    </el-dialog>
  </div>
</template>

<style scoped>
.product-gallery{display:flex;flex-wrap:wrap;gap:12px}.gallery-item{position:relative;width:132px;height:132px}.gallery-item :deep(.el-image){width:100%;height:100%;border:1px solid #e1e7ed;border-radius:6px}.gallery-main{position:absolute;top:6px;left:6px;padding:2px 7px;border-radius:3px;background:#009b8e;color:#fff;font-size:11px}
.product-toolbar .el-select { width: 165px; }.product-toolbar .el-input { width: 205px; }.catalog-note { padding: 9px 22px; color: #708399; background: #f7f9fc; font-size: 12px; border-bottom: 1px solid #edf0f4; }.detail-head { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }.tab-actions { display:flex; justify-content:flex-end; margin: 0 0 12px; }.offer-card { display:flex; align-items:center; gap:12px; padding:14px; margin-bottom:12px; background:#f8fafc; border:1px solid #e7ebf1; border-radius:8px; }.offer-fields { display:grid; grid-template-columns: 1.6fr 1.2fr 120px 100px; gap:10px; flex:1; }.offer-fields label { display:grid; gap:5px; color:#677b91; font-size:11px; }.offer-fields .el-input-number { width:100%; }.report-layout { display:grid; grid-template-columns:300px minmax(0,1fr); gap:24px; }.report-form { display:grid; gap:14px; align-content:start; }.report-form :deep(.el-upload-dragger) { padding:18px 10px; width:100%; }.upload-symbol { color:#009d91; font-size:42px; line-height:1; }.report-form small { display:block; color:#929eae; margin-top:6px; }.report-buttons { display:flex; gap:8px; }.report-buttons .el-button { flex:1; }.history-title { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:14px; }.history-title h3 { margin:0; font-size:17px; }.history-title p { margin:4px 0 0; color:#929eae; font-size:12px; }
@media(max-width:800px) { .report-layout { grid-template-columns:1fr; }.offer-fields { grid-template-columns:1fr 1fr; } }
</style>
