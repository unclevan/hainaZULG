<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import PageHeading from "@/shared/PageHeading.vue";
import { portal } from "@/shared/portal";
import { useDemoStore } from "@/domain/store";
import { useProductStore, type Product } from "@/domain/products";
import { downloadCsv, inventoryAsOf, type InventoryPosition } from "@/domain/catalogInsights";
import { useTransferStore } from "@/domain/transfers";

interface Row { product: Product; positions: InventoryPosition[]; available: number; locked: number; inTransit: number; onHand: number }
const router = useRouter();
const demo = useDemoStore();
const catalog = useProductStore();
const transfers = useTransferStore();
const isScc = portal === "scc";
const supplierId = ref("");
const keyword = ref("");
const warehouseId = ref("");
const stockFilter = ref<string[]>([]);
const page = ref(1);
const size = ref(10);
const detail = ref<Row>();
const detailOpen = ref(false);
const effectiveSupplierId = computed(() => isScc ? demo.activeSupplierId : supplierId.value);
const scopeName = computed(() => isScc ? demo.activeSupplier?.name || "当前供应商" : supplierId.value ? demo.getSupplier(supplierId.value)?.name || "所选供应商" : "全部供应商");
const supplierNames = (product: Product) => [...new Set(product.offers.map(offer => demo.getSupplier(offer.supplierId)?.name || "未知供应商"))].join("、") || "—";
const supplierProducts = computed(() => catalog.products.filter(product => product.offers.length > 0 && (!effectiveSupplierId.value || product.offers.some(offer => offer.supplierId === effectiveSupplierId.value))));
const warehouses = computed(() => [...new Map(transfers.positions.map(position => [position.warehouseId, position.warehouse])).entries()].map(([id, name]) => ({ id, name })));
const rows = computed<Row[]>(() => supplierProducts.value.map(product => {
  const positions = transfers.positions.filter(item => item.productCode === product.code && (!warehouseId.value || item.warehouseId === warehouseId.value));
  const available = positions.reduce((sum, item) => sum + item.available, 0);
  const locked = positions.reduce((sum, item) => sum + item.locked, 0);
  const inTransit = positions.reduce((sum, item) => sum + item.inTransit, 0);
  return { product, positions, available, locked, inTransit, onHand: available + locked };
}).filter(row => {
  const q = keyword.value.trim().toLowerCase();
  return (!warehouseId.value || row.positions.length > 0)
    && (!q || [row.product.code, row.product.name, ...row.product.barcodes].some(value => value.toLowerCase().includes(q)))
    && (!stockFilter.value.length || stockFilter.value.some(value => value === "available" && row.available > 0 || value === "zero" && row.positions.length > 0 && row.available === 0 || value === "transit" && row.inTransit > 0 || value === "missing" && row.positions.length === 0));
}));
const visible = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value));
const totals = computed(() => rows.value.reduce((sum, row) => ({ products: sum.products + 1, availableProducts: sum.availableProducts + Number(row.available > 0), zeroProducts: sum.zeroProducts + Number(row.positions.length > 0 && row.available === 0), transitProducts: sum.transitProducts + Number(row.inTransit > 0), missingProducts: sum.missingProducts + Number(row.positions.length === 0) }), { products: 0, availableProducts: 0, zeroProducts: 0, transitProducts: 0, missingProducts: 0 }));
const warehousesForDetail = computed(() => detail.value ? transfers.positions.filter(item => item.productCode === detail.value!.product.code && (!warehouseId.value || item.warehouseId === warehouseId.value)) : []);
function reset() { keyword.value = ""; supplierId.value = ""; warehouseId.value = ""; stockFilter.value = []; page.value = 1; }
function open(row: Row) { detail.value = row; detailOpen.value = true; }
function exportRows() {
  downloadCsv("供应商关联商品库存.csv", [["查询供应商", "关联供应商", "商品编码", "商品条码", "商品名称", "规格", "单位", "可用库存", "锁定库存", "现货合计", "在途库存", "基础快照时间"], ...rows.value.map(row => [scopeName.value, isScc ? scopeName.value : supplierNames(row.product), row.product.code, row.product.barcodes[0] || "", row.product.name, row.product.specification, row.product.unit, row.positions.length ? row.available : "", row.positions.length ? row.locked : "", row.positions.length ? row.onHand : "", row.positions.length ? row.inTransit : "", row.positions.length ? inventoryAsOf : ""])]);
}
</script>

<template>
  <div>
    <PageHeading eyebrow="资料查询 / INVENTORY" title="供应商库存查询" :description="isScc ? '查看本企业关联商品在各门店仓的库存快照。' : '查看全部供应商关联商品库存，并可按供应商筛选。'" />
    <div class="scope-note"><strong>{{ scopeName }}</strong><span>数据口径：关联商品库存，不代表由某一家供应商独占。全部供应商视图中同一商品只汇总一次；现货 = 可用 + 锁定，在途单列。调拨、盘点调账、库存调整和报损叠加到基础快照。</span><span>基础快照：{{ inventoryAsOf }}</span></div>
    <div class="insight-stats"><div><small>关联商品</small><strong>{{ totals.products }}</strong><span>种</span></div><div><small>有可用库存</small><strong>{{ totals.availableProducts }}</strong><span>种</span></div><div><small>可用库存为零</small><strong>{{ totals.zeroProducts }}</strong><span>种</span></div><div><small>有在途库存</small><strong>{{ totals.transitProducts }}</strong><span>种</span></div><div><small>暂无快照</small><strong>{{ totals.missingProducts }}</strong><span>种</span></div></div>
    <section class="surface">
      <div class="toolbar inventory-toolbar"><el-select v-if="!isScc" v-model="supplierId" clearable filterable placeholder="全部供应商" @change="page = 1"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-input v-model="keyword" clearable placeholder="商品编码／条码／名称" @keyup.enter="page = 1" @clear="page = 1" /><el-select v-model="warehouseId" clearable placeholder="全部仓库" @change="page = 1"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="stockFilter" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部库存状态" @change="page = 1"><el-option label="有可用库存" value="available" /><el-option label="可用为零" value="zero" /><el-option label="有在途库存" value="transit" /><el-option label="暂无快照" value="missing" /></el-select><el-button type="primary" @click="page = 1">查询</el-button><el-button @click="reset">清空</el-button><span class="toolbar-spacer" /><el-button type="success" plain @click="exportRows">导出 CSV</el-button></div>
      <div class="table-wrap"><el-table :data="visible" row-key="product.code" empty-text="暂无符合条件的库存记录">
        <el-table-column label="商品编码" width="145"><template #default="{ row }"><a class="text-link code-text" @click="open(row)">{{ row.product.code }}</a></template></el-table-column>
        <el-table-column label="商品条码" width="145"><template #default="{ row }"><span class="code-text">{{ row.product.barcodes[0] || '—' }}</span></template></el-table-column>
        <el-table-column label="商品名称" min-width="210" show-overflow-tooltip><template #default="{ row }">{{ row.product.name }}</template></el-table-column>
        <el-table-column v-if="!isScc" label="关联供应商" min-width="180" show-overflow-tooltip><template #default="{ row }">{{ supplierNames(row.product) }}</template></el-table-column>
        <el-table-column label="规格" width="105"><template #default="{ row }">{{ row.product.specification || '—' }}</template></el-table-column>
        <el-table-column label="可用库存" width="105" align="right"><template #default="{ row }"><strong>{{ row.positions.length ? row.available : '—' }}</strong></template></el-table-column>
        <el-table-column label="锁定库存" width="105" align="right"><template #default="{ row }">{{ row.positions.length ? row.locked : '—' }}</template></el-table-column>
        <el-table-column label="现货合计" width="105" align="right"><template #default="{ row }">{{ row.positions.length ? row.onHand : '—' }}</template></el-table-column>
        <el-table-column label="在途库存" width="105" align="right"><template #default="{ row }">{{ row.positions.length ? row.inTransit : '—' }}</template></el-table-column>
        <el-table-column label="单位" width="80"><template #default="{ row }">{{ row.product.unit }}</template></el-table-column>
        <el-table-column label="仓库数" width="90" align="center"><template #default="{ row }">{{ row.positions.length }}</template></el-table-column>
        <el-table-column label="操作" width="90" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="open(row)">查看明细</el-button></template></el-table-column>
      </el-table></div>
      <div class="table-footer"><span>共 {{ rows.length }} 种商品；数量按各商品单位分别统计</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="rows.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`仓库库存 · ${detail?.product.name || ''}`" size="min(760px, 100vw)">
      <template v-if="detail"><el-descriptions :column="2" border><el-descriptions-item label="商品编码">{{ detail.product.code }}</el-descriptions-item><el-descriptions-item label="商品条码">{{ detail.product.barcodes[0] || '—' }}</el-descriptions-item><el-descriptions-item label="规格 / 单位">{{ detail.product.specification }} / {{ detail.product.unit }}</el-descriptions-item><el-descriptions-item label="基础快照">{{ inventoryAsOf }}（叠加调拨、盘点、调整和报损）</el-descriptions-item><el-descriptions-item v-if="!isScc" label="关联供应商">{{ supplierNames(detail.product) }}</el-descriptions-item></el-descriptions>
        <h3 class="section-title" style="margin-top:24px">按仓库查看</h3><el-table :data="warehousesForDetail" border empty-text="暂无仓库库存记录"><el-table-column prop="store" label="门店" min-width="150" /><el-table-column prop="warehouse" label="仓库" min-width="145" /><el-table-column prop="available" label="可用" width="75" align="right" /><el-table-column prop="locked" label="锁定" width="75" align="right" /><el-table-column label="现货" width="75" align="right"><template #default="{ row }">{{ row.available + row.locked }}</template></el-table-column><el-table-column prop="inTransit" label="在途" width="75" align="right" /></el-table>
        <div class="info-note" style="margin-top:20px">{{ isScc ? '本页只展示当前供应商可查询的关联商品数量；库存归属需在 PSI 核对。' : '同一商品可以关联多个供应商，本页展示商品库存，不能直接按供货关系拆分库存归属。' }}</div><el-button style="margin-top:16px" type="primary" plain @click="detailOpen = false; router.push(isScc ? '/catalog/products' : '/products')">查看商品资料</el-button>
      </template>
    </el-drawer>
  </div>
</template>

<style scoped>
.scope-note { display:flex; flex-wrap:wrap; gap:8px 20px; align-items:center; margin-bottom:18px; padding:13px 17px; border:1px solid #dce9f3; border-radius:9px; background:#f2f7fc; color:#62758a; font-size:12px; }.scope-note strong { color:#003f88; }.insight-stats { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:14px; margin-bottom:18px; }.insight-stats > div { background:#fff; border:1px solid #e7ebf1; border-radius:10px; padding:17px 19px; }.insight-stats small { display:block; color:#8795a7; font-size:12px; }.insight-stats strong { display:inline-block; margin:6px 7px 0 0; color:#203951; font-size:26px; }.insight-stats span { color:#9aa6b4; font-size:11px; }.inventory-toolbar .el-input { width:250px; }.inventory-toolbar .el-select { width:180px; }@media(max-width:800px){.insight-stats{grid-template-columns:repeat(2,minmax(0,1fr));}}
</style>
