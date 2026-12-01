<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import { useSupplyChainStore, type PurchaseOrder } from "@/domain/supplyChain";
import { isSupplierRole } from "@/shared/navigation";

const demo = useDemoStore();
const flow = useSupplyChainStore();
const supplierSide = computed(() => isSupplierRole(demo.role));
const keyword = ref("");
const status = ref("");
const rows = computed(() => flow.orders.filter(item =>
  (!supplierSide.value || item.supplierId === demo.activeSupplierId) &&
  (!status.value || item.status === status.value) &&
  (!keyword.value || [item.id, demo.getSupplier(item.supplierId)?.name || "", item.store].some(value => value.includes(keyword.value.trim())))
));
const current = ref<PurchaseOrder>();
const detailOpen = ref(false);
const note = ref("");
function show(item: PurchaseOrder) { current.value = item; note.value = item.supplierNote || ""; detailOpen.value = true; }
function confirm() {
  if (!current.value || !supplierSide.value || current.value.supplierId !== demo.activeSupplierId) return;
  try { flow.confirmOrder(current.value.id, note.value); ElMessage.success("订单已确认"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
</script>

<template>
  <div>
    <PageHeading eyebrow="订单管理" title="采购订单接收" description="查看 PSI 已下发的采购订单、商品明细和供应商确认状态。" />
    <section class="surface">
      <div class="toolbar">
        <el-input v-model="keyword" clearable placeholder="搜索订单号、供应商或门店" style="width: 300px" />
        <el-select v-model="status" clearable placeholder="全部状态" style="width: 160px"><el-option v-for="value in ['已下发','部分到货','已完成']" :key="value" :label="value" :value="value" /></el-select>
        <span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 笔订单</span>
      </div>
      <div class="table-wrap"><el-table :data="rows" empty-text="暂无匹配订单">
        <el-table-column prop="id" label="采购订单号" min-width="150" />
        <el-table-column v-if="!supplierSide" label="供应商" min-width="180"><template #default="{row}">{{ demo.getSupplier(row.supplierId)?.name }}</template></el-table-column>
        <el-table-column prop="store" label="收货门店" min-width="160" />
        <el-table-column prop="issuedAt" label="下发日期" width="125" />
        <el-table-column label="订单金额" width="120"><template #default="{row}">¥{{ flow.ordered(row).toFixed(2) }}</template></el-table-column>
        <el-table-column label="供应商确认" width="125"><template #default="{row}"><el-tag :type="row.supplierConfirmedAt ? 'success' : 'warning'">{{ row.supplierConfirmedAt ? '已确认' : '待确认' }}</el-tag></template></el-table-column>
        <el-table-column prop="status" label="到货状态" width="110" />
        <el-table-column label="操作" width="96" fixed="right"><template #default="{row}"><el-button link type="primary" @click="show(row)">查看详情</el-button></template></el-table-column>
      </el-table></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`采购订单 ${current?.id || ''}`" size="min(760px, 95vw)">
      <template v-if="current">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="供应商">{{ demo.getSupplier(current.supplierId)?.name }}</el-descriptions-item>
          <el-descriptions-item label="收货门店">{{ current.store }}</el-descriptions-item>
          <el-descriptions-item label="收货仓库">{{ current.warehouse }}</el-descriptions-item>
          <el-descriptions-item label="下发日期">{{ current.issuedAt }}</el-descriptions-item>
          <el-descriptions-item label="订单金额">¥{{ flow.ordered(current).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="确认时间">{{ current.supplierConfirmedAt || '待确认' }}</el-descriptions-item>
        </el-descriptions>
        <h3 class="section-title" style="margin-top: 25px">商品明细</h3>
        <el-table :data="current.lines" border>
          <el-table-column prop="sku" label="SKU" width="115" /><el-table-column prop="name" label="商品" min-width="170" />
          <el-table-column prop="quantity" label="订购数量" width="100" /><el-table-column prop="unit" label="单位" width="75" />
          <el-table-column label="采购单价" width="100"><template #default="{row}">¥{{ row.price.toFixed(2) }}</template></el-table-column>
          <el-table-column label="已收数量" width="90"><template #default="{$index}">{{ flow.received(current!, $index) }}</template></el-table-column>
        </el-table>
        <div class="info-note" style="margin-top: 18px">订单主数据由 PSI 管理。供应商确认仅记录 SCC 协同状态；到货以 PSI 验收单为准。</div>
        <el-form v-if="supplierSide && current.supplierId === demo.activeSupplierId && !current.supplierConfirmedAt" label-position="top" style="margin-top: 22px">
          <el-form-item label="确认备注（选填）"><el-input v-model="note" type="textarea" :rows="3" maxlength="200" show-word-limit /></el-form-item>
          <el-button type="primary" @click="confirm">确认接收订单</el-button>
        </el-form>
        <p v-else-if="current.supplierNote" class="muted">确认备注：{{ current.supplierNote }}</p>
      </template>
    </el-drawer>
  </div>
</template>
