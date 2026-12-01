<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import { useSupplyChainStore, type Statement } from "@/domain/supplyChain";
import { isSupplierRole } from "@/shared/navigation";

const demo = useDemoStore();
const flow = useSupplyChainStore();
const supplierSide = computed(() => isSupplierRole(demo.role));
const canCreate = computed(() => demo.role === "admin" || demo.role === "reviewer");
const canResolve = computed(() => demo.role === "admin" || demo.role === "finance");
const rows = computed(() => flow.statements.filter(item => !supplierSide.value || item.supplierId === demo.activeSupplierId));
const current = ref<Statement>();
const detailOpen = ref(false);
const note = ref("");
const createOpen = ref(false);
const supplierId = ref("");
const period = ref("2026-11");
function show(item: Statement) { current.value = item; note.value = ""; detailOpen.value = true; }
function create() {
  try { flow.createStatement(supplierId.value, period.value); createOpen.value = false; ElMessage.success("对账单已生成"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
function review(agreed: boolean) {
  if (!current.value || !supplierSide.value || current.value.supplierId !== demo.activeSupplierId) return;
  try { flow.reviewStatement(current.value.id, agreed, note.value); ElMessage.success(agreed ? "对账已确认" : "差异已提交"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
function resend() {
  if (!current.value || !canResolve.value) return;
  try { flow.resendStatement(current.value.id, note.value); ElMessage.success("对账单已重新提交供应商"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
const amount = (item: Statement) => item.receiptAmount - item.returnAmount;
</script>

<template>
  <div>
    <PageHeading eyebrow="财务管理" title="对账单查询" description="PSI 汇总验收与退货单据；供应商确认金额或提交差异。">
      <el-button v-if="canCreate" type="primary" @click="createOpen = true">生成对账单</el-button>
    </PageHeading>
    <section class="surface">
      <div class="surface-header"><div><h2>供应商对账单</h2><p>金额 = 验收入库金额 − 采购退货金额；费用扣款由 PSI 财务结算处理。</p></div></div>
      <div class="table-wrap"><el-table :data="rows" empty-text="暂无对账单">
        <el-table-column prop="id" label="对账单号" min-width="150" />
        <el-table-column v-if="!supplierSide" label="供应商" min-width="180"><template #default="{row}">{{ demo.getSupplier(row.supplierId)?.name }}</template></el-table-column>
        <el-table-column prop="period" label="结算期间" width="120" />
        <el-table-column label="验收金额" width="120"><template #default="{row}">¥{{ row.receiptAmount.toFixed(2) }}</template></el-table-column>
        <el-table-column label="退货金额" width="120"><template #default="{row}">¥{{ row.returnAmount.toFixed(2) }}</template></el-table-column>
        <el-table-column label="对账金额" width="120"><template #default="{row}"><strong>¥{{ amount(row).toFixed(2) }}</strong></template></el-table-column>
        <el-table-column label="确认状态" width="110"><template #default="{row}"><el-tag :type="row.status === '已确认' ? 'success' : row.status === '有差异' ? 'danger' : 'warning'">{{ row.status }}</el-tag></template></el-table-column>
        <el-table-column label="操作" width="95" fixed="right"><template #default="{row}"><el-button link type="primary" @click="show(row)">查看详情</el-button></template></el-table-column>
      </el-table></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`对账单 ${current?.id || ''}`" size="min(680px, 95vw)">
      <template v-if="current">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="供应商">{{ demo.getSupplier(current.supplierId)?.name }}</el-descriptions-item>
          <el-descriptions-item label="结算期间">{{ current.period }}</el-descriptions-item>
          <el-descriptions-item label="对账金额">¥{{ amount(current).toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="确认状态">{{ current.status }}</el-descriptions-item>
          <el-descriptions-item label="确认日期">{{ current.confirmedAt || '—' }}</el-descriptions-item>
          <el-descriptions-item label="差异/处理说明">{{ current.note || '—' }}</el-descriptions-item>
        </el-descriptions>
        <h3 class="section-title" style="margin-top:25px">关联验收单</h3>
        <el-table :data="flow.receipts.filter(item => current?.receiptIds.includes(item.id))" border>
          <el-table-column prop="id" label="验收单号" min-width="150" /><el-table-column prop="orderId" label="采购订单" min-width="150" /><el-table-column prop="receivedAt" label="验收日期" width="120" />
          <el-table-column label="实收数量" width="100"><template #default="{row}">{{ row.quantities.reduce((a: number,b: number) => a+b,0) }}</template></el-table-column>
        </el-table>
        <h3 class="section-title" style="margin-top:25px">关联采购退货单</h3>
        <el-table :data="flow.returns.filter(item => current?.returnIds?.includes(item.id))" empty-text="本期无已入账退货" border><el-table-column prop="id" label="退货单号" min-width="150" /><el-table-column prop="orderId" label="原采购订单" min-width="150" /><el-table-column prop="outboundAt" label="出库日期" width="120" /><el-table-column label="退货金额" width="120"><template #default="{row}">¥{{ flow.returnAmount(row).toFixed(2) }}</template></el-table-column></el-table>
        <div v-if="supplierSide && current.supplierId === demo.activeSupplierId && current.status === '待确认'" style="margin-top:24px">
          <el-input v-model="note" type="textarea" :rows="3" placeholder="如有差异，请填写单据和差异原因" maxlength="300" show-word-limit />
          <div style="display:flex;gap:10px;margin-top:14px"><el-button type="primary" @click="review(true)">确认对账</el-button><el-button @click="review(false)">提交差异</el-button></div>
        </div>
        <div v-if="canResolve && current.status === '有差异'" style="margin-top:24px">
          <p class="muted">供应商差异：{{ current.note }}</p><el-input v-model="note" type="textarea" :rows="3" placeholder="填写核实与处理说明" />
          <el-button type="primary" style="margin-top:14px" @click="resend">重新提交确认</el-button>
        </div>
      </template>
    </el-drawer>
    <el-dialog v-model="createOpen" title="生成对账单" width="min(520px, 94vw)">
      <el-form label-position="top">
        <el-form-item label="供应商" required><el-select v-model="supplierId" filterable placeholder="选择供应商" style="width:100%"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select></el-form-item>
        <el-form-item label="结算月份" required><el-date-picker v-model="period" type="month" value-format="YYYY-MM" style="width:100%" /></el-form-item>
      </el-form>
      <template #footer><el-button @click="createOpen = false">取消</el-button><el-button type="primary" @click="create">生成</el-button></template>
    </el-dialog>
  </div>
</template>
