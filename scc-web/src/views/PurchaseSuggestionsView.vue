<script setup lang="ts">
import { computed, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { useRouter } from "vue-router";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import { useSupplyChainStore, type PurchaseSuggestion } from "@/domain/supplyChain";

const demo = useDemoStore();
const flow = useSupplyChainStore();
const router = useRouter();
const supplierId = ref("");
const status = ref<string[]>([]);
const keyword = ref("");
const rows = computed(() => flow.suggestions.filter(item => (!supplierId.value || item.supplierId === supplierId.value) && (!status.value.length || status.value.includes(item.status)) && (!keyword.value.trim() || [item.id, item.store, item.source, demo.getSupplier(item.supplierId)?.name || ""].some(text => text.includes(keyword.value.trim())))));
const current = ref<PurchaseSuggestion>();
const open = ref(false);
const lines = ref<PurchaseSuggestion["lines"]>([]);
const total = computed(() => lines.value.reduce((sum, line) => sum + line.quantity * line.price, 0));
function show(item: PurchaseSuggestion) { current.value = item; lines.value = structuredClone(item.lines); open.value = true; }
function save() { if (!current.value) return; try { flow.updateSuggestion(current.value.id, lines.value); ElMessage.success("建议明细已保存"); } catch (error) { ElMessage.warning((error as Error).message); } }
function convert() { if (!current.value) return; try { flow.updateSuggestion(current.value.id, lines.value); const order = flow.convertSuggestion(current.value.id); open.value = false; ElMessage.success(`已生成采购订单草稿 ${order.id}`); router.push("/orders/receipts"); } catch (error) { ElMessage.warning((error as Error).message); } }
async function ignore(item: PurchaseSuggestion) { try { await ElMessageBox.confirm(`确认忽略建议单 ${item.id}？`, "忽略采购建议", { type: "warning" }); flow.ignoreSuggestion(item.id); open.value = false; ElMessage.success("建议单已忽略"); } catch { /* cancelled */ } }
</script>

<template>
  <div><PageHeading eyebrow="订单管理 / PURCHASE SUGGESTION" title="采购建议" description="由低库存或临期预警生成；采购员核对数量和价格后转成采购订单草稿。" />
    <section class="surface"><div class="toolbar"><el-select v-model="supplierId" clearable filterable placeholder="全部供应商" style="width:210px"><el-option v-for="item in demo.suppliers" :key="item.id" :label="item.name" :value="item.id" /></el-select><el-select v-model="status" multiple collapse-tags collapse-tags-tooltip clearable placeholder="全部状态" style="width:175px"><el-option v-for="item in ['待处理','已转订单','已忽略']" :key="item" :label="item" :value="item" /></el-select><el-input v-model="keyword" clearable placeholder="建议单号、门店或来源" style="width:250px" /><span class="toolbar-spacer" /><span class="muted">共 {{ rows.length }} 条建议</span></div>
      <div class="table-wrap"><el-table :data="rows" row-key="id" empty-text="暂无采购建议"><el-table-column prop="id" label="建议单号" width="160" /><el-table-column label="供应商" min-width="185"><template #default="{ row }">{{ demo.getSupplier(row.supplierId)?.name }}</template></el-table-column><el-table-column prop="store" label="需求门店" min-width="160" /><el-table-column prop="source" label="建议来源" width="120" /><el-table-column label="商品数" width="90" align="center"><template #default="{ row }">{{ row.lines.length }}</template></el-table-column><el-table-column prop="createdAt" label="生成日期" width="120" /><el-table-column label="状态" width="110"><template #default="{ row }"><el-tag :type="row.status === '待处理' ? 'warning' : row.status === '已转订单' ? 'success' : 'info'">{{ row.status }}</el-tag></template></el-table-column><el-table-column label="操作" width="100" fixed="right"><template #default="{ row }"><el-button link type="primary" @click="show(row)">查看处理</el-button></template></el-table-column></el-table></div>
    </section>
    <el-drawer v-model="open" :title="`采购建议 ${current?.id || ''}`" size="min(800px, 100vw)"><template v-if="current"><el-descriptions :column="2" border><el-descriptions-item label="供应商">{{ demo.getSupplier(current.supplierId)?.name }}</el-descriptions-item><el-descriptions-item label="建议来源">{{ current.source }}</el-descriptions-item><el-descriptions-item label="门店 / 仓库">{{ current.store }} / {{ current.warehouse }}</el-descriptions-item><el-descriptions-item label="状态">{{ current.status }}</el-descriptions-item><el-descriptions-item v-if="current.orderId" label="已转订单">{{ current.orderId }}</el-descriptions-item></el-descriptions><h3 class="section-title" style="margin-top:24px">建议商品明细</h3><el-table :data="lines" border><el-table-column prop="sku" label="商品编码" width="125" /><el-table-column prop="name" label="商品名称" min-width="165" /><el-table-column prop="available" label="当前可用" width="95" /><el-table-column prop="safetyStock" label="安全库存" width="95" /><el-table-column label="建议采购量" width="135"><template #default="{ row }"><el-input-number v-model="row.quantity" :disabled="current?.status !== '待处理'" :min="1" :step="1" controls-position="right" style="width:110px" /></template></el-table-column><el-table-column label="采购单价" width="130"><template #default="{ row }"><el-input-number v-model="row.price" :disabled="current?.status !== '待处理'" :min="0" :precision="2" :step="0.1" controls-position="right" style="width:110px" /></template></el-table-column><el-table-column prop="unit" label="单位" width="70" /></el-table><p class="muted" style="text-align:right">预估采购金额：¥{{ total.toFixed(2) }}</p><div v-if="current.status === '待处理'" class="drawer-actions"><el-button @click="save">保存调整</el-button><el-button type="primary" @click="convert">转采购订单草稿</el-button><el-button type="danger" plain @click="ignore(current)">忽略建议</el-button></div><div class="info-note" style="margin-top:20px">建议量仅供采购员参考；正式订单仍需提交审批，审批通过后才下发供应商。</div></template></el-drawer>
  </div>
</template>

<style scoped>.drawer-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:20px}</style>
