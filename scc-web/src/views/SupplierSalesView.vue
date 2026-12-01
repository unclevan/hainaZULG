<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import PageHeading from "@/shared/PageHeading.vue";
import { portal } from "@/shared/portal";
import { useDemoStore } from "@/domain/store";
import { useProductStore, type Product } from "@/domain/products";
import { downloadCsv, salesChannels, salesDays, type SalesDay } from "@/domain/catalogInsights";

interface Row { product: Product; days: SalesDay[]; sold: number; returned: number; net: number; grossAmount: number; returnAmount: number; netAmount: number }
const router = useRouter();
const demo = useDemoStore();
const catalog = useProductStore();
const isScc = portal === "scc";
const supplierId = ref("");
const keyword = ref("");
const storeFilter = ref("");
const channel = ref("");
const dateRange = ref<[string, string]>(["2026-11-24", "2026-11-30"]);
const page = ref(1);
const size = ref(10);
const detail = ref<Row>();
const detailOpen = ref(false);
const effectiveSupplierId = computed(() => isScc ? demo.activeSupplierId : supplierId.value);
const scopeName = computed(() => isScc ? demo.activeSupplier?.name || "当前供应商" : supplierId.value ? demo.getSupplier(supplierId.value)?.name || "所选供应商" : "全部供应商");
const supplierNames = (product: Product) => [...new Set(product.offers.map(offer => demo.getSupplier(offer.supplierId)?.name || "未知供应商"))].join("、") || "—";
const supplierProducts = computed(() => catalog.products.filter(product => product.offers.length > 0 && (!effectiveSupplierId.value || product.offers.some(offer => offer.supplierId === effectiveSupplierId.value))));
const stores = [...new Set(salesDays.map(item => item.store))];
const scopedDays = computed(() => {
  const codes = new Set(supplierProducts.value.map(product => product.code));
  return salesDays.filter(item => codes.has(item.productCode)
    && dateRange.value?.length === 2 && item.day >= dateRange.value[0] && item.day <= dateRange.value[1]
    && (!storeFilter.value || item.store === storeFilter.value)
    && (!channel.value || item.channel === channel.value));
});
const rows = computed<Row[]>(() => supplierProducts.value.map(product => {
  const days = scopedDays.value.filter(item => item.productCode === product.code);
  const sold = days.reduce((sum, item) => sum + item.soldQuantity, 0);
  const returned = days.reduce((sum, item) => sum + item.returnedQuantity, 0);
  const grossAmount = days.reduce((sum, item) => sum + item.salesAmount, 0);
  const returnAmount = days.reduce((sum, item) => sum + item.returnAmount, 0);
  return { product, days, sold, returned, net: sold - returned, grossAmount, returnAmount, netAmount: grossAmount - returnAmount };
}).filter(row => row.days.length && (!keyword.value.trim() || [row.product.code, row.product.name, ...row.product.barcodes].some(value => value.toLowerCase().includes(keyword.value.trim().toLowerCase())))));
const visible = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value));
const totals = computed(() => rows.value.reduce((sum, row) => ({ products: sum.products + 1, returnProducts: sum.returnProducts + Number(row.returned > 0), grossAmount: sum.grossAmount + row.grossAmount, netAmount: sum.netAmount + row.netAmount }), { products: 0, returnProducts: 0, grossAmount: 0, netAmount: 0 }));
const trend = computed(() => {
  const grouped = new Map<string, number>();
  rows.value.flatMap(row => row.days).forEach(item => grouped.set(item.day, (grouped.get(item.day) || 0) + item.salesAmount - item.returnAmount));
  const max = Math.max(1, ...grouped.values());
  return [...grouped.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([day, amount]) => ({ day, amount, height: Math.max(4, amount / max * 100) }));
});
const detailDays = computed(() => [...(detail.value?.days || [])].sort((a, b) => b.day.localeCompare(a.day) || a.store.localeCompare(b.store)));
function setPeriod(days: 7 | 30) { dateRange.value = [days === 7 ? "2026-11-24" : "2026-11-01", "2026-11-30"]; page.value = 1; }
function reset() { keyword.value = ""; supplierId.value = ""; storeFilter.value = ""; channel.value = ""; setPeriod(7); }
function open(row: Row) { detail.value = row; detailOpen.value = true; }
function exportRows() {
  downloadCsv("供应商关联商品销量.csv", [["查询供应商", "关联供应商", "开始日期", "结束日期", "商品编码", "商品条码", "商品名称", "规格", "单位", "销售数量", "退货数量", "净销量", "销售金额", "退货金额", "净销售额"], ...rows.value.map(row => [scopeName.value, isScc ? scopeName.value : supplierNames(row.product), dateRange.value[0], dateRange.value[1], row.product.code, row.product.barcodes[0] || "", row.product.name, row.product.specification, row.product.unit, row.sold, row.returned, row.net, row.grossAmount.toFixed(2), row.returnAmount.toFixed(2), row.netAmount.toFixed(2)])]);
}
</script>

<template>
  <div>
    <PageHeading eyebrow="资料查询 / SALES" title="供应商销量查询" :description="isScc ? '查看本企业关联商品的零售、团购和提货券销量。' : '查看全部供应商关联商品销量，并可按供应商筛选。'" />
    <div class="scope-note"><strong>{{ scopeName }}</strong><span>数据口径：关联商品销售，不能据此认定每笔销售由某一家供应商供货。全部供应商视图中同一商品只汇总一次；净额已扣减退货。</span><span>演示数据：2026-11-01 至 2026-11-30</span></div>
    <div class="insight-stats"><div><small>有销售的商品</small><strong>{{ totals.products }}</strong><span>种</span></div><div><small>有退货的商品</small><strong>{{ totals.returnProducts }}</strong><span>种</span></div><div><small>销售金额</small><strong>¥{{ totals.grossAmount.toFixed(2) }}</strong></div><div><small>净销售额</small><strong>¥{{ totals.netAmount.toFixed(2) }}</strong></div></div>
    <section class="surface">
      <div class="toolbar sales-toolbar"><el-select v-if="!isScc" v-model="supplierId" clearable filterable placeholder="全部供应商" @change="page = 1"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-input v-model="keyword" clearable placeholder="商品编码／条码／名称" @keyup.enter="page = 1" @clear="page = 1" /><el-select v-model="storeFilter" clearable placeholder="全部门店" @change="page = 1"><el-option v-for="item in stores" :key="item" :label="item" :value="item" /></el-select><el-select v-model="channel" clearable placeholder="全部渠道" @change="page = 1"><el-option v-for="item in salesChannels" :key="item" :label="item" :value="item" /></el-select><el-date-picker v-model="dateRange" type="daterange" :clearable="false" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" @change="page = 1" /><el-button-group><el-button @click="setPeriod(7)">近 7 天</el-button><el-button @click="setPeriod(30)">近 30 天</el-button></el-button-group><el-button type="primary" @click="page = 1">查询</el-button><el-button @click="reset">清空</el-button><el-button type="success" plain @click="exportRows">导出 CSV</el-button></div>
      <div class="sales-trend"><div class="trend-heading"><strong>净销售额趋势</strong><small>按日汇总 · 当前筛选范围</small></div><div v-if="trend.length" class="trend-bars"><div v-for="item in trend" :key="item.day" class="trend-column" :title="`${item.day} · ¥${item.amount.toFixed(2)}`"><div class="trend-bar" :style="{ height: `${item.height}%` }" /><span>{{ item.day.slice(5) }}</span></div></div><div v-else class="trend-empty">所选期间没有演示销售记录</div></div>
      <div class="table-wrap"><el-table :data="visible" row-key="product.code" empty-text="暂无符合条件的销量记录">
        <el-table-column label="商品编码" width="145"><template #default="{ row }"><a class="text-link code-text" @click="open(row)">{{ row.product.code }}</a></template></el-table-column>
        <el-table-column label="商品条码" width="145"><template #default="{ row }"><span class="code-text">{{ row.product.barcodes[0] || '—' }}</span></template></el-table-column>
        <el-table-column label="商品名称" min-width="215" show-overflow-tooltip><template #default="{ row }">{{ row.product.name }}</template></el-table-column>
        <el-table-column v-if="!isScc" label="关联供应商" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ supplierNames(row.product) }}</template></el-table-column>
        <el-table-column label="规格" width="100"><template #default="{ row }">{{ row.product.specification || '—' }}</template></el-table-column>
        <el-table-column label="销售数量" width="100" align="right"><template #default="{ row }">{{ row.sold }}</template></el-table-column>
        <el-table-column label="退货数量" width="100" align="right"><template #default="{ row }">{{ row.returned }}</template></el-table-column>
        <el-table-column label="净销量" width="95" align="right"><template #default="{ row }"><strong>{{ row.net }}</strong></template></el-table-column>
        <el-table-column label="净销售额" width="125" align="right"><template #default="{ row }"><strong>¥{{ row.netAmount.toFixed(2) }}</strong></template></el-table-column>
        <el-table-column label="单位" width="75"><template #default="{ row }">{{ row.product.unit }}</template></el-table-column>
        <el-table-column label="操作" width="95" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="open(row)">销售明细</el-button></template></el-table-column>
      </el-table></div><div class="table-footer"><span>共 {{ rows.length }} 种商品；数量按各商品单位分别统计</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="rows.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`销售明细 · ${detail?.product.name || ''}`" size="min(860px, 100vw)"><template v-if="detail"><el-descriptions :column="2" border><el-descriptions-item label="商品编码">{{ detail.product.code }}</el-descriptions-item><el-descriptions-item label="商品条码">{{ detail.product.barcodes[0] || '—' }}</el-descriptions-item><el-descriptions-item label="查询期间">{{ dateRange?.join(' 至 ') }}</el-descriptions-item><el-descriptions-item label="净销售额">¥{{ detail.netAmount.toFixed(2) }}</el-descriptions-item><el-descriptions-item v-if="!isScc" label="关联供应商">{{ supplierNames(detail.product) }}</el-descriptions-item></el-descriptions><h3 class="section-title" style="margin-top:24px">按日、门店与渠道</h3><el-table :data="detailDays" border empty-text="暂无销售记录"><el-table-column prop="day" label="销售日期" width="115" /><el-table-column prop="store" label="门店" min-width="150" /><el-table-column prop="channel" label="渠道" width="105" /><el-table-column prop="soldQuantity" label="销量" width="72" align="right" /><el-table-column prop="returnedQuantity" label="退货" width="72" align="right" /><el-table-column label="净销售额" width="115" align="right"><template #default="{ row }">¥{{ (row.salesAmount - row.returnAmount).toFixed(2) }}</template></el-table-column></el-table><div class="info-note" style="margin-top:20px">金额按消费者实际销售与退货口径展示，不等于供货结算金额。</div><el-button style="margin-top:16px" type="primary" plain @click="detailOpen = false; router.push(isScc ? '/catalog/products' : '/products')">查看商品资料</el-button></template></el-drawer>
  </div>
</template>

<style scoped>
.scope-note { display:flex; flex-wrap:wrap; gap:8px 20px; align-items:center; margin-bottom:18px; padding:13px 17px; border:1px solid #dce9f3; border-radius:9px; background:#f2f7fc; color:#62758a; font-size:12px; }.scope-note strong { color:#003f88; }.insight-stats { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; margin-bottom:18px; }.insight-stats > div { background:#fff; border:1px solid #e7ebf1; border-radius:10px; padding:17px 19px; }.insight-stats small { display:block; color:#8795a7; font-size:12px; }.insight-stats strong { display:inline-block; margin:6px 7px 0 0; color:#203951; font-size:24px; }.insight-stats span { color:#9aa6b4; font-size:11px; }.sales-toolbar .el-input { width:215px; }.sales-toolbar .el-select { width:150px; }.sales-toolbar :deep(.el-date-editor) { width:270px; min-height:48px; }.sales-trend { padding:17px 22px 10px; border-bottom:1px solid #edf0f4; }.trend-heading { display:flex; align-items:baseline; gap:12px; margin-bottom:10px; }.trend-heading strong { color:#2a3d53; font-size:14px; }.trend-heading small { color:#98a5b4; }.trend-bars { display:flex; align-items:end; gap:5px; height:128px; overflow-x:auto; padding-bottom:4px; }.trend-column { flex:1 0 22px; max-width:52px; height:100%; display:flex; flex-direction:column; justify-content:flex-end; align-items:center; gap:4px; }.trend-bar { width:100%; min-height:4px; border-radius:3px 3px 0 0; background:#4077ae; }.trend-column span { color:#9aa8b8; font-size:9px; white-space:nowrap; }.trend-empty { color:#9aa8b8; padding:30px 0; font-size:12px; }@media(max-width:800px){.insight-stats{grid-template-columns:repeat(2,minmax(0,1fr));}}
</style>
