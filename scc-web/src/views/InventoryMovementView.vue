<script setup lang="ts">
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import PageHeading from "@/shared/PageHeading.vue";
import { downloadCsv } from "@/domain/catalogInsights";
import { useTransferStore, warehouses } from "@/domain/transfers";

const route = useRoute();
const router = useRouter();
const stock = useTransferStore();
const warehouseId = ref(typeof route.query.warehouse === "string" ? route.query.warehouse : "");
const keyword = ref(typeof route.query.product === "string" ? route.query.product : "");
const types = ref<string[]>([]);
const dates = ref<[string, string] | null>(null);
const page = ref(1);
const size = ref(10);
const all = computed(() => [
  ...stock.movements.map(row => ({ id: row.id, documentId: row.transferId, warehouseId: row.warehouseId, productCode: row.productCode, productName: row.productName, type: row.type, quantity: row.type === "调拨出" ? -row.quantity : row.quantity, before: row.before, after: row.after, occurredAt: row.occurredAt, batch: row.batch, actor: row.actor, reason: "" })),
  ...stock.stockEntries
].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt) || b.id.localeCompare(a.id)));
const rows = computed(() => all.value.filter(row => (!warehouseId.value || row.warehouseId === warehouseId.value) && (!types.value.length || types.value.includes(row.type)) && (!dates.value || row.occurredAt.slice(0, 10) >= dates.value[0] && row.occurredAt.slice(0, 10) <= dates.value[1]) && (!keyword.value.trim() || [row.documentId, row.productCode, row.productName, row.batch].some(value => value.toLowerCase().includes(keyword.value.trim().toLowerCase())))));
const visible = computed(() => rows.value.slice((page.value - 1) * size.value, page.value * size.value));
function reset() { warehouseId.value = ""; keyword.value = ""; types.value = []; dates.value = null; page.value = 1; }
function exportRows() { downloadCsv("库存变动流水.csv", [["流水号", "业务单号", "时间", "仓库", "商品编码", "商品名称", "类型", "变动数量", "变动前可用", "变动后可用", "批次", "原因", "操作人"], ...rows.value.map(row => [row.id, row.documentId, row.occurredAt, stock.warehouse(row.warehouseId)?.name || "", row.productCode, row.productName, row.type, row.quantity, row.before, row.after, row.batch, row.reason, row.actor])]); }
function openDocument(row: (typeof all.value)[number]) { router.push(row.type.startsWith("调拨") ? { path: "/inventory/transfers", query: { id: row.documentId } } : row.type === "盘点调账" ? { path: "/inventory/counts", query: { id: row.documentId } } : row.type === "报损出库" ? { path: "/inventory/waste", query: { id: row.documentId } } : { path: "/inventory/adjustments", query: { id: row.documentId } }); }
</script>

<template>
  <div><PageHeading eyebrow="库存管理 / AUDIT" title="库存变动流水" description="按时间追溯调拨、盘点和调整的库存记账记录。流水只追加，不在此修改。" />
    <div class="info-note" style="margin-bottom:18px">当前包含原型里已发生的调拨、盘点调账、库存调整和报损；采购、销售及退货入出库接入后沿用同一流水口径。</div>
    <section class="surface"><div class="toolbar"><el-input v-model="keyword" clearable placeholder="单号／商品／批次" style="width:230px" @keyup.enter="page = 1" /><el-select v-model="warehouseId" clearable filterable placeholder="全部仓库" style="width:185px" @change="page = 1"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="types" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部变动类型" style="width:170px" @change="page = 1"><el-option v-for="item in ['调拨出','调拨入','盘点调账','库存调整','报损出库']" :key="item" :label="item" :value="item" /></el-select><el-date-picker v-model="dates" type="daterange" value-format="YYYY-MM-DD" range-separator="至" start-placeholder="开始日期" end-placeholder="结束日期" style="width:260px" @change="page = 1" /><el-button type="primary" @click="page = 1">查询</el-button><el-button @click="reset">清空</el-button><span class="toolbar-spacer" /><el-button type="success" plain @click="exportRows">导出 CSV</el-button></div>
      <div class="table-wrap"><el-table :data="visible" row-key="id" empty-text="暂无符合条件的库存流水"><el-table-column prop="occurredAt" label="记账时间" width="155" /><el-table-column label="仓库" min-width="145"><template #default="{ row }">{{ stock.warehouse(row.warehouseId)?.name }}</template></el-table-column><el-table-column prop="type" label="业务类型" width="110" /><el-table-column prop="productCode" label="商品编码" width="130" /><el-table-column prop="productName" label="商品名称" min-width="180" show-overflow-tooltip /><el-table-column label="变动量" width="90" align="right"><template #default="{ row }"><strong :class="row.quantity < 0 ? 'decrease' : 'increase'">{{ row.quantity > 0 ? '+' : '' }}{{ row.quantity }}</strong></template></el-table-column><el-table-column prop="before" label="变动前可用" width="100" align="right" /><el-table-column prop="after" label="变动后可用" width="100" align="right" /><el-table-column prop="batch" label="批次" width="125" /><el-table-column prop="actor" label="操作人" width="110" /><el-table-column label="业务单号" width="170"><template #default="{ row }"><el-button link type="primary" @click="openDocument(row)">{{ row.documentId }}</el-button></template></el-table-column></el-table></div>
      <div class="table-footer"><span>共 {{ rows.length }} 条流水</span><el-pagination v-model:current-page="page" v-model:page-size="size" :total="rows.length" :page-sizes="[10, 20, 50]" layout="prev, pager, next, sizes" /></div>
    </section>
  </div>
</template>

<style scoped>.decrease{color:#df4a18}.increase{color:#285340}</style>
