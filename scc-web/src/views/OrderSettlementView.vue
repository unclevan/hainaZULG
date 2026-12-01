<script setup lang="ts">
import { computed, ref } from "vue";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import { useSupplyChainStore, type PurchaseOrder } from "@/domain/supplyChain";
import { isSupplierRole } from "@/shared/navigation";

const demo = useDemoStore();
const flow = useSupplyChainStore();
const supplierSide = computed(() => isSupplierRole(demo.role));
const keyword = ref("");
const rows = computed(() => flow.orders.filter(item =>
  (!supplierSide.value || item.supplierId === demo.activeSupplierId) &&
  (!keyword.value || [item.id, item.store, demo.getSupplier(item.supplierId)?.name || ""].some(value => value.includes(keyword.value.trim())))
));
const current = ref<PurchaseOrder>();
const detailOpen = ref(false);
const receiptsFor = (item: PurchaseOrder) => flow.receipts.filter(row => row.orderId === item.id);
const returnsFor = (item: PurchaseOrder) => flow.returns.filter(row => row.orderId === item.id && row.status === "已出库");
const statementsFor = (item: PurchaseOrder) => flow.statements.filter(row => row.receiptIds.some(id => receiptsFor(item).some(receipt => receipt.id === id)) || (row.returnIds || []).some(id => returnsFor(item).some(ret => ret.id === id)));
const receivedAmount = (item: PurchaseOrder) => receiptsFor(item).reduce((total, receipt) => total + receipt.quantities.reduce((sum, q, index) => sum + q * (item.lines[index]?.price || 0), 0), 0);
const returnAmount = (item: PurchaseOrder) => returnsFor(item).reduce((sum, row) => sum + flow.returnAmount(row), 0);
</script>

<template>
  <div>
    <PageHeading eyebrow="订单管理" title="订退单结算查询" description="按原采购订单追溯发货、验收、退货和对账；兼容旧单号与门店字段。" />
    <section class="surface">
      <div class="toolbar"><el-input v-model="keyword" clearable placeholder="搜索订单号、门店或供应商" style="width:300px" /><span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 笔</span></div>
      <div class="table-wrap"><el-table :data="rows" empty-text="暂无匹配记录">
        <el-table-column prop="id" label="采购订单" min-width="150" />
        <el-table-column v-if="!supplierSide" label="供应商" min-width="180"><template #default="{row}">{{ demo.getSupplier(row.supplierId)?.name }}</template></el-table-column>
        <el-table-column prop="store" label="门店" min-width="160" />
        <el-table-column label="订单金额" width="120"><template #default="{row}">¥{{ flow.ordered(row).toFixed(2) }}</template></el-table-column>
        <el-table-column label="验收金额" width="120"><template #default="{row}">¥{{ receivedAmount(row).toFixed(2) }}</template></el-table-column>
        <el-table-column label="退货金额" width="120"><template #default="{row}">¥{{ returnAmount(row).toFixed(2) }}</template></el-table-column>
        <el-table-column label="净额" width="120"><template #default="{row}">¥{{ (receivedAmount(row) - returnAmount(row)).toFixed(2) }}</template></el-table-column>
        <el-table-column label="验收批次" width="100"><template #default="{row}">{{ receiptsFor(row).length }}</template></el-table-column>
        <el-table-column label="对账状态" width="120"><template #default="{row}"><el-tag :type="statementsFor(row).some(item => item.status === '已确认') ? 'success' : statementsFor(row).length ? 'warning' : 'info'">{{ statementsFor(row).some(item => item.status === '已确认') ? '已确认' : statementsFor(row).length ? '待处理' : '未生成' }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="90" fixed="right"><template #default="{row}"><el-button link type="primary" @click="current = row; detailOpen = true">查看链路</el-button></template></el-table-column>
      </el-table></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`业务链路 ${current?.id || ''}`" size="min(720px, 95vw)">
      <template v-if="current">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="供应商">{{ demo.getSupplier(current.supplierId)?.name }}</el-descriptions-item>
          <el-descriptions-item label="采购订单">{{ current.id }}</el-descriptions-item>
          <el-descriptions-item label="采购金额">¥{{ flow.ordered(current).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="验收金额">¥{{ receivedAmount(current).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="退货金额">¥{{ returnAmount(current).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="订退净额">¥{{ (receivedAmount(current) - returnAmount(current)).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="订单状态">{{ current.status }}</el-descriptions-item>
          <el-descriptions-item label="供应商确认">{{ current.supplierConfirmedAt || '待确认' }}</el-descriptions-item>
        </el-descriptions>
        <h3 class="section-title" style="margin-top:24px">发货与验收</h3>
        <el-timeline v-if="flow.shipments.some(item => item.orderId === current?.id)">
          <el-timeline-item v-for="item in flow.shipments.filter(row => row.orderId === current?.id)" :key="item.id" :timestamp="item.sentAt" :type="item.receiptId ? 'success' : 'primary'">
            <strong>{{ item.id }}</strong> · {{ item.logisticsNo }} · {{ item.receiptId ? `验收单 ${item.receiptId}` : '待验收' }}
          </el-timeline-item>
        </el-timeline><p v-else class="muted">暂无发货通知</p>
        <h3 class="section-title" style="margin-top:24px">采购退货</h3>
        <el-table :data="returnsFor(current)" empty-text="暂无已出库退货单" border><el-table-column prop="id" label="退货单号" min-width="150" /><el-table-column prop="reason" label="退货原因" min-width="140" /><el-table-column label="退货数量" width="90"><template #default="{row}">{{ row.lines.reduce((sum: number, line: PurchaseOrder['lines'][number]) => sum + line.quantity, 0) }}</template></el-table-column><el-table-column label="金额" width="100"><template #default="{row}">¥{{ flow.returnAmount(row).toFixed(2) }}</template></el-table-column><el-table-column prop="outboundAt" label="出库日期" width="110" /></el-table>
        <h3 class="section-title" style="margin-top:24px">对账记录</h3>
        <el-table :data="statementsFor(current)" empty-text="暂无关联对账单" border>
          <el-table-column prop="id" label="对账单" min-width="150" /><el-table-column prop="period" label="期间" width="110" />
          <el-table-column prop="status" label="状态" width="100" /><el-table-column prop="confirmedAt" label="确认日期" width="120" />
        </el-table>
        <div class="info-note" style="margin-top:20px">结算查询按已验收与已出库退货计算；费用扣款与最终付款以 PSI 财务单据为准。</div>
      </template>
    </el-drawer>
  </div>
</template>
