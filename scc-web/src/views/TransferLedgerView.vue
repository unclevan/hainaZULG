<script setup lang="ts">
import { computed, ref } from "vue";
import { useRouter } from "vue-router";
import PageHeading from "@/shared/PageHeading.vue";
import { downloadCsv } from "@/domain/catalogInsights";
import { useTransferStore, warehouses } from "@/domain/transfers";

const flow = useTransferStore();
const router = useRouter();
const keyword = ref("");
const warehouseId = ref("");
const type = ref("");
const rows = computed(() => flow.movements.filter(item => (!warehouseId.value || item.warehouseId === warehouseId.value) && (!type.value || item.type === type.value) && (!keyword.value.trim() || [item.transferId, item.productCode, item.productName, item.batch].some(value => value.includes(keyword.value.trim())))));
function exportRows() { downloadCsv("调拨库存流水.csv", [["流水号","调拨单号","时间","仓库","商品编码","商品名称","类型","变动数量","变动前","变动后","批次","操作人"], ...rows.value.map(item => [item.id,item.transferId,item.occurredAt,flow.warehouse(item.warehouseId)?.name || "",item.productCode,item.productName,item.type,item.type === "调拨出" ? -item.quantity : item.quantity,item.before,item.after,item.batch,item.actor])]); }
</script>

<template>
  <div><PageHeading eyebrow="库存管理 / AUDIT" title="调拨库存流水" description="逐笔查看源仓出库与目标仓入库；申请和审批不改变可用库存。" />
    <section class="surface"><div class="toolbar"><el-input v-model="keyword" clearable placeholder="调拨单、商品编码或批次" style="width:270px" /><el-select v-model="warehouseId" clearable filterable placeholder="全部仓库" style="width:185px"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="type" clearable placeholder="全部变动" style="width:135px"><el-option label="调拨出" value="调拨出" /><el-option label="调拨入" value="调拨入" /></el-select><span class="toolbar-spacer" /><el-button type="success" plain @click="exportRows">导出 CSV</el-button></div><div class="table-wrap"><el-table :data="rows" row-key="id" empty-text="暂无调拨库存流水"><el-table-column prop="occurredAt" label="操作时间" width="160" /><el-table-column label="仓库" min-width="145"><template #default="{row}">{{ flow.warehouse(row.warehouseId)?.name }}</template></el-table-column><el-table-column prop="type" label="类型" width="90" /><el-table-column prop="productCode" label="商品编码" width="130" /><el-table-column prop="productName" label="商品名称" min-width="165" /><el-table-column label="变动数量" width="105" align="right"><template #default="{row}"><strong :class="row.type === '调拨出' ? 'out' : 'in'">{{ row.type === '调拨出' ? '-' : '+' }}{{ row.quantity }}</strong></template></el-table-column><el-table-column prop="before" label="变动前" width="90" align="right" /><el-table-column prop="after" label="变动后" width="90" align="right" /><el-table-column prop="batch" label="批次号" width="125" /><el-table-column prop="actor" label="操作人" width="110" /><el-table-column label="关联调拨单" width="165"><template #default="{row}"><el-button link type="primary" @click="router.push({path:'/inventory/transfers',query:{id:row.transferId}})">{{ row.transferId }}</el-button></template></el-table-column></el-table></div></section>
  </div>
</template>

<style scoped>.out{color:#df4a18}.in{color:#285340}</style>
