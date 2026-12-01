<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { ElMessage } from "element-plus";
import PageHeading from "@/shared/PageHeading.vue";
import { useProductStore } from "@/domain/products";
import { useTransferStore, warehouses, type Transfer, type TransferLine } from "@/domain/transfers";

const route = useRoute();
const router = useRouter();
const catalog = useProductStore();
const flow = useTransferStore();
const mode = computed(() => route.path.endsWith("/outbound") ? "outbound" : route.path.endsWith("/inbound") ? "inbound" : "manage");
const titles = { manage: "调拨单管理", outbound: "调拨出库", inbound: "调拨收货" };
const descriptions = { manage: "创建调拨申请，跨门店审批，同门店不同仓自动通过。", outbound: "源仓核对库存和批次后出库，商品转为目标仓在途。", inbound: "目标仓按实收数量入库，短少留在差异处理中。" };
const keyword = ref("");
const sourceFilter = ref("");
const targetFilter = ref("");
const statusFilter = ref<string[]>([]);
const allStatuses = ["待审批", "已审批", "在途", "差异待处理", "已入库", "已驳回"];
const rows = computed(() => flow.transfers.filter(item =>
  (mode.value === "manage" || mode.value === "outbound" && item.status === "已审批" || mode.value === "inbound" && ["在途", "差异待处理"].includes(item.status)) &&
  (!sourceFilter.value || item.sourceId === sourceFilter.value) && (!targetFilter.value || item.targetId === targetFilter.value) &&
  (!statusFilter.value.length || statusFilter.value.includes(item.status)) &&
  (!keyword.value.trim() || [item.id, item.reason, item.logisticsNo || ""].some(value => value.includes(keyword.value.trim())))
));
const counts = computed(() => ({ approval: flow.transfers.filter(item => item.status === "待审批").length, outbound: flow.transfers.filter(item => item.status === "已审批").length, transit: flow.transfers.filter(item => item.status === "在途").length, variance: flow.transfers.filter(item => item.status === "差异待处理").length }));
const current = ref<Transfer>();
const detailOpen = ref(false);
const actionNote = ref("");
const logisticsNo = ref("");
const expectedAt = ref("");
const batches = ref<string[]>([]);
const received = ref<number[]>([]);
function show(item: Transfer) { current.value = item; actionNote.value = ""; logisticsNo.value = item.logisticsNo || ""; expectedAt.value = item.expectedAt || ""; batches.value = item.lines.map(line => line.batch); received.value = item.lines.map(line => line.sent); detailOpen.value = true; }
watch(() => route.query.id, value => { if (typeof value === "string") { const item = flow.transfer(value); if (item) show(item); } }, { immediate: true });
function act(kind: "approve" | "reject" | "outbound" | "receive" | "resolve") {
  if (!current.value) return;
  try {
    if (kind === "approve" || kind === "reject") flow.approve(current.value.id, kind === "approve", actionNote.value);
    if (kind === "outbound") flow.outbound(current.value.id, logisticsNo.value, expectedAt.value, batches.value, "源仓管员");
    if (kind === "receive") flow.receive(current.value.id, received.value, actionNote.value, "目标仓收货员");
    if (kind === "resolve") flow.resolve(current.value.id, actionNote.value);
    ElMessage.success(({ approve: "审批通过", reject: "已驳回", outbound: "源仓已出库，商品进入在途", receive: "收货结果已记录", resolve: "差异处理已登记" })[kind]);
  } catch (error) { ElMessage.warning((error as Error).message); }
}
const createOpen = ref(false);
const sourceId = ref("");
const targetId = ref("");
const reason = ref("");
const draftLines = ref<TransferLine[]>([]);
const sourceProducts = computed(() => catalog.products.filter(item => flow.available(sourceId.value, item.code) > 0));
const automatic = computed(() => !!sourceId.value && !!targetId.value && flow.warehouse(sourceId.value)?.store === flow.warehouse(targetId.value)?.store);
function startCreate() { sourceId.value = ""; targetId.value = ""; reason.value = ""; draftLines.value = []; createOpen.value = true; }
function addLine() { draftLines.value.push({ productCode: "", productName: "", unit: "", quantity: 1, sent: 0, received: 0, batch: "" }); }
function selectProduct(line: TransferLine, code: string) { const product = sourceProducts.value.find(item => item.code === code); if (product) Object.assign(line, { productCode: code, productName: product.name, unit: product.unit, quantity: 1 }); }
function create() {
  try { const item = flow.create({ sourceId: sourceId.value, targetId: targetId.value, reason: reason.value, requestedBy: "仓管 / 总部", lines: draftLines.value }); createOpen.value = false; show(item); ElMessage.success(item.approvalMode === "自动审批" ? "同店调拨已自动审批" : "调拨申请已提交审批"); }
  catch (error) { ElMessage.warning((error as Error).message); }
}
const total = (lines: TransferLine[], field: "quantity" | "sent" | "received") => lines.reduce((sum, line) => sum + line[field], 0);
function go(path: string) { detailOpen.value = false; router.push(path); }
</script>

<template>
  <div>
    <PageHeading eyebrow="库存管理 / TRANSFER" :title="titles[mode]" :description="descriptions[mode]"><el-button v-if="mode === 'manage'" type="primary" @click="startCreate">新建调拨申请</el-button></PageHeading>
    <div class="transfer-stats"><button @click="go('/inventory/transfers')"><small>待审批</small><strong>{{ counts.approval }}</strong></button><button @click="go('/inventory/transfers/outbound')"><small>待出库</small><strong>{{ counts.outbound }}</strong></button><button @click="go('/inventory/transfers/inbound')"><small>在途待收</small><strong>{{ counts.transit }}</strong></button><button @click="go('/inventory/transfers/inbound')"><small>差异待处理</small><strong>{{ counts.variance }}</strong></button></div>
    <section class="surface"><div class="toolbar"><el-input v-model="keyword" clearable placeholder="调拨单号、原因或配送单号" style="width:250px" /><el-select v-model="sourceFilter" clearable filterable placeholder="全部源仓" style="width:170px"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="targetFilter" clearable filterable placeholder="全部目标仓" style="width:170px"><el-option v-for="item in warehouses" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-if="mode === 'manage'" v-model="statusFilter" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部状态" style="width:185px"><el-option v-for="item in allStatuses" :key="item" :label="item" :value="item" /></el-select><span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 笔</span></div>
      <div class="table-wrap"><el-table :data="rows" row-key="id" empty-text="暂无符合条件的调拨单"><el-table-column prop="id" label="调拨单号" min-width="155" /><el-table-column label="源仓 → 目标仓" min-width="265"><template #default="{row}">{{ flow.warehouse(row.sourceId)?.name }} → {{ flow.warehouse(row.targetId)?.name }}</template></el-table-column><el-table-column prop="reason" label="调拨原因" min-width="145" show-overflow-tooltip /><el-table-column label="品项 / 申请量" width="120"><template #default="{row}">{{ row.lines.length }} / {{ total(row.lines, 'quantity') }}</template></el-table-column><el-table-column prop="approvalMode" label="审批方式" width="105" /><el-table-column label="出库 / 实收" width="110"><template #default="{row}">{{ total(row.lines, 'sent') }} / {{ total(row.lines, 'received') }}</template></el-table-column><el-table-column prop="createdAt" label="申请时间" width="155" /><el-table-column label="状态" width="120"><template #default="{row}"><el-tag :type="row.status === '差异待处理' ? 'danger' : row.status === '已入库' ? 'success' : row.status === '待审批' ? 'warning' : 'info'">{{ row.status }}</el-tag></template></el-table-column><el-table-column label="操作" width="95" fixed="right"><template #default="{row}"><el-button link type="primary" @click="show(row)">查看处理</el-button></template></el-table-column></el-table></div>
    </section>
    <el-drawer v-model="detailOpen" :title="`调拨单 ${current?.id || ''}`" size="min(820px,96vw)"><template v-if="current"><el-descriptions :column="2" border><el-descriptions-item label="源仓">{{ flow.warehouse(current.sourceId)?.name }}</el-descriptions-item><el-descriptions-item label="目标仓">{{ flow.warehouse(current.targetId)?.name }}</el-descriptions-item><el-descriptions-item label="调拨原因">{{ current.reason }}</el-descriptions-item><el-descriptions-item label="当前状态">{{ current.status }}</el-descriptions-item><el-descriptions-item label="申请人 / 时间">{{ current.requestedBy }} · {{ current.createdAt }}</el-descriptions-item><el-descriptions-item label="审批方式 / 单号">{{ current.approvalMode }} · {{ current.approvalNo || '待审批' }}</el-descriptions-item><el-descriptions-item label="出库 / 预计到货">{{ current.outboundAt || '—' }} / {{ current.expectedAt || '—' }}</el-descriptions-item><el-descriptions-item label="实收 / 处理">{{ current.receivedAt || '—' }} / {{ current.resolvedAt || '—' }}</el-descriptions-item></el-descriptions><p v-if="current.rejectedReason" class="muted">驳回原因：{{ current.rejectedReason }}</p><p v-if="current.varianceReason" class="variance-note">收货差异：{{ current.varianceReason }}<br v-if="current.resolution" />{{ current.resolution ? `处理结果：${current.resolution}` : '' }}</p><h3 class="section-title" style="margin-top:24px">商品与数量</h3><el-table :data="current.lines" border><el-table-column prop="productCode" label="商品编码" width="125" /><el-table-column prop="productName" label="商品名称" min-width="155" /><el-table-column prop="quantity" label="申请" width="65" /><el-table-column prop="sent" label="出库" width="65" /><el-table-column prop="received" label="实收" width="65" /><el-table-column prop="unit" label="单位" width="65" /><el-table-column prop="batch" label="批次" width="120" /></el-table>
      <div v-if="current.status === '待审批'" class="actions"><el-input v-model="actionNote" type="textarea" :rows="2" placeholder="驳回时请填写原因" /><el-button type="primary" @click="act('approve')">审批通过</el-button><el-button @click="act('reject')">驳回</el-button></div>
      <div v-if="current.status === '已审批'" class="actions"><p class="muted">源仓库存出库后，商品记在目标仓在途，不计入目标仓可用库存。</p><div v-for="(line,index) in current.lines" :key="line.productCode" class="line-control"><span>{{ line.productName }} · 申请 {{ line.quantity }} {{ line.unit }} · 源仓可用 {{ flow.available(current.sourceId,line.productCode) }}</span><el-input v-model="batches[index]" placeholder="批次号" /></div><el-input v-model="logisticsNo" placeholder="配送 / 运单号" /><el-date-picker v-model="expectedAt" type="date" value-format="YYYY-MM-DD" placeholder="预计到货日" style="width:100%" /><el-button type="primary" @click="act('outbound')">确认源仓出库</el-button></div>
      <div v-if="current.status === '在途'" class="actions"><p class="muted">请按目标仓实际收货登记；少收须填写差异原因，差额保留待处理。</p><div v-for="(line,index) in current.lines" :key="line.productCode" class="line-control"><span>{{ line.productName }} · 发出 {{ line.sent }} {{ line.unit }} · 批次 {{ line.batch }}</span><el-input-number v-model="received[index]" :min="0" :max="line.sent" :step="1" /></div><el-input v-model="actionNote" type="textarea" :rows="2" placeholder="收货差异原因（有差异时必填）" /><el-button type="primary" @click="act('receive')">确认目标仓收货</el-button></div>
      <div v-if="current.status === '差异待处理'" class="actions"><p class="muted">差额 {{ total(current.lines,'sent') - total(current.lines,'received') }} 件仍列为在途待处理。核实后填写责任、补发或损耗处理结论。</p><el-input v-model="actionNote" type="textarea" :rows="3" placeholder="填写差异处理结论与责任说明" /><el-button type="primary" @click="act('resolve')">登记差异结论并关闭</el-button></div><el-button style="margin-top:20px" plain @click="go('/inventory/transfers/ledger')">查看关联库存流水</el-button></template></el-drawer>
    <el-dialog v-model="createOpen" title="新建调拨申请" width="min(760px,95vw)"><el-form label-position="top"><div class="warehouse-pair"><el-form-item label="源仓" required><el-select v-model="sourceId" filterable style="width:100%" @change="draftLines = []"><el-option v-for="item in warehouses" :key="item.id" :label="`${item.name}（${item.store}）`" :value="item.id" /></el-select></el-form-item><el-form-item label="目标仓" required><el-select v-model="targetId" filterable style="width:100%"><el-option v-for="item in warehouses.filter(row => row.id !== sourceId)" :key="item.id" :label="`${item.name}（${item.store}）`" :value="item.id" /></el-select></el-form-item></div><el-alert v-if="sourceId && targetId" :title="automatic ? '同店不同仓：提交后自动审批' : '跨门店或中心仓：提交后等待钉钉审批'" type="info" :closable="false" style="margin-bottom:15px" /><el-form-item label="调拨原因" required><el-input v-model="reason" type="textarea" :rows="2" /></el-form-item><h3 class="section-title">调拨商品</h3><div v-for="(line,index) in draftLines" :key="index" class="draft-line"><el-select :model-value="line.productCode" filterable placeholder="源仓有库存的商品" @update:model-value="selectProduct(line,$event)"><el-option v-for="item in sourceProducts" :key="item.code" :label="`${item.code} · ${item.name}（可用 ${flow.available(sourceId,item.code)}）`" :value="item.code" /></el-select><el-input-number v-model="line.quantity" :min="1" :max="line.productCode ? flow.available(sourceId,line.productCode) : 1" :step="1" /><el-button type="danger" plain @click="draftLines.splice(index,1)">删除</el-button></div><el-button :disabled="!sourceId || !sourceProducts.length" @click="addLine">添加商品</el-button></el-form><template #footer><el-button @click="createOpen = false">取消</el-button><el-button type="primary" @click="create">提交申请</el-button></template></el-dialog>
  </div>
</template>

<style scoped>.transfer-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px;margin-bottom:18px}.transfer-stats button{text-align:left;background:#fff;border:1px solid #e7ebf1;border-radius:10px;padding:17px 19px;cursor:pointer}.transfer-stats small{display:block;color:#8493a5}.transfer-stats strong{display:block;margin-top:7px;color:#003f88;font-size:25px}.actions{display:flex;gap:12px;flex-wrap:wrap;margin-top:22px}.actions>.el-input,.actions>.el-date-picker,.actions>.line-control,.actions>p{width:100%}.line-control{display:flex;align-items:center;justify-content:space-between;gap:12px}.line-control .el-input{width:185px}.variance-note{padding:12px 15px;background:#fff6f1;color:#a84722;border-radius:8px}.warehouse-pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}.draft-line{display:grid;grid-template-columns:1fr 140px 75px;gap:8px;margin:10px 0}.draft-line .el-select{width:100%}@media(max-width:700px){.transfer-stats{grid-template-columns:repeat(2,1fr)}.warehouse-pair{grid-template-columns:1fr}.draft-line{grid-template-columns:1fr 1fr}.draft-line .el-select{grid-column:1/-1}.line-control{flex-direction:column;align-items:stretch}}</style>
