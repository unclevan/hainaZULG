<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import PageHeading from "@/shared/PageHeading.vue";
import { useProductStore } from "@/domain/products";
import { useTransferStore, warehouses } from "@/domain/transfers";
import { inventoryAsOf, downloadCsv } from "@/domain/catalogInsights";

const router = useRouter();
const catalog = useProductStore();
const stock = useTransferStore();
const warehouseId = ref("");
const keyword = ref("");
const states = ref<string[]>([]);
const page = ref(1);
const size = ref(10);
const rows = computed(() => stock.positions.map(pos => ({ ...pos, key: `${pos.warehouseId}:${pos.productCode}`, product: catalog.products.find(item => item.code === pos.productCode) })).filter(row => {
  const q = keyword.value.trim().toLowerCase();
  return (!warehouseId.value || row.warehouseId === warehouseId.value) &&
    (!q || [row.productCode, row.product?.name || "", ...(row.product?.barcodes || [])].some(value => value.toLowerCase().includes(q))) &&
    (!states.value.length || states.value.some(value => value === "available" && row.available > 0 || value === "zero" && row.available === 0 || value === "locked" && row.locked > 0 || value === "transit" && row.inTransit > 0));
}));
const visible = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value));
const stats = computed(() => ({ positions: rows.value.length, products: new Set(rows.value.map(row => row.productCode)).size, warehouses: new Set(rows.value.map(row => row.warehouseId)).size, transit: rows.value.filter(row => row.inTransit > 0).length }));
function reset() { warehouseId.value = ""; keyword.value = ""; states.value = []; page.value = 1; }
function exportRows() { downloadCsv("库存总账.csv", [["门店", "仓库", "商品编码", "条码", "商品名称", "规格", "单位", "可用", "锁定", "现货", "在途", "最后变动时间"], ...rows.value.map(row => [row.store, row.warehouse, row.productCode, row.product?.barcodes[0] || "", row.product?.name || "", row.product?.specification || "", row.product?.unit || "", row.available, row.locked, row.available + row.locked, row.inTransit, row.updatedAt])]); }
</script>

<template>
  <div>
    <PageHeading eyebrow="库存管理 / INVENTORY" title="库存总账" description="按商品和仓库查看可用、锁定、现货及在途数量，追溯库存来源。"><el-button type="primary" plain @click="router.push('/inventory/movements')">查看变动流水</el-button></PageHeading>
    <div class="info-note inventory-note">基础快照截至 {{ inventoryAsOf }}；当前叠加调拨、盘点调账、库存调整和报损。采购验收与销售流水尚未接入这份演示总账。数量按各商品单位统计，不跨商品求和；移动平均成本等待正式采购数据接入。</div>
    <div class="inventory-stats"><div><small>商品仓库记录</small><strong>{{ stats.positions }}</strong></div><div><small>商品种类</small><strong>{{ stats.products }}</strong></div><div><small>涉及仓库</small><strong>{{ stats.warehouses }}</strong></div><div><small>有在途的记录</small><strong>{{ stats.transit }}</strong></div></div>
    <section class="surface">
      <div class="toolbar"><el-select v-model="warehouseId" clearable filterable placeholder="全部仓库" style="width:200px" @change="page = 1"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-input v-model="keyword" clearable placeholder="商品编码／条码／名称" style="width:250px" @keyup.enter="page = 1" /><el-select v-model="states" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部库存状态" style="width:190px" @change="page = 1"><el-option label="有可用库存" value="available" /><el-option label="可用为零" value="zero" /><el-option label="有锁定库存" value="locked" /><el-option label="有在途库存" value="transit" /></el-select><el-button type="primary" @click="page = 1">查询</el-button><el-button @click="reset">清空</el-button><span class="toolbar-spacer" /><el-button type="success" plain @click="exportRows">导出 CSV</el-button></div>
      <div class="table-wrap"><el-table :data="visible" row-key="key" empty-text="暂无符合条件的库存记录"><el-table-column prop="store" label="门店" min-width="150" /><el-table-column prop="warehouse" label="仓库" min-width="140" /><el-table-column prop="productCode" label="商品编码" width="130" /><el-table-column label="商品名称" min-width="200" show-overflow-tooltip><template #default="{ row }">{{ row.product?.name || row.productCode }}</template></el-table-column><el-table-column label="规格／单位" width="120"><template #default="{ row }">{{ row.product?.specification || '—' }} / {{ row.product?.unit || '—' }}</template></el-table-column><el-table-column prop="available" label="可用" width="75" align="right" /><el-table-column prop="locked" label="锁定" width="75" align="right" /><el-table-column label="现货" width="75" align="right"><template #default="{ row }">{{ row.available + row.locked }}</template></el-table-column><el-table-column prop="inTransit" label="在途" width="75" align="right" /><el-table-column prop="updatedAt" label="最后变动" width="155" /><el-table-column label="操作" width="100" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="router.push({ path: '/inventory/movements', query: { warehouse: row.warehouseId, product: row.productCode } })">查看流水</el-button></template></el-table-column></el-table></div>
      <div class="table-footer"><span>共 {{ rows.length }} 条商品仓库记录</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="rows.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </section>
  </div>
</template>

<style scoped>.inventory-note{margin-bottom:18px}.inventory-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}.inventory-stats>div{padding:16px 18px;background:#fff;border:1px solid #e7ebf1;border-radius:10px}.inventory-stats small{display:block;color:#8191a4}.inventory-stats strong{display:block;margin-top:5px;font-size:25px;color:#003f88}@media(max-width:800px){.inventory-stats{grid-template-columns:repeat(2,1fr)}}</style>
