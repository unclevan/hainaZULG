<script setup lang="ts">
import { reactive, ref } from "vue";
import { ElMessage, ElMessageBox } from "element-plus";
import { Plus } from "@element-plus/icons-vue";
import PageHeading from "@/shared/PageHeading.vue";
import { useDemoStore } from "@/domain/store";
import type { Contact } from "@/domain/types";

const store = useDemoStore();
const contactOpen = ref(false);
const editingContactId = ref("");
const form = reactive({ name: "", department: "", position: "", mobile: "", email: "", primary: false });
function openContact(contact?: Contact) {
  editingContactId.value = contact?.id || "";
  Object.assign(form, contact || { name: "", department: "", position: "", mobile: "", email: "", primary: false });
  contactOpen.value = true;
}
function saveContact() {
  const supplier = store.activeSupplier;
  if (!supplier || !form.name.trim() || !form.mobile.trim()) { ElMessage.warning("请填写联系人姓名和手机号"); return; }
  if (editingContactId.value) store.updateContact(supplier.id, editingContactId.value, { ...form });
  else store.addContact(supplier.id, { ...form });
  contactOpen.value = false;
  ElMessage.success("联系人已保存");
}
async function deleteContact(id: string) {
  const supplier = store.activeSupplier;
  if (!supplier) return;
  try {
    await ElMessageBox.confirm("确定移除此联系人？", "移除联系人", { type: "warning" });
    store.removeContact(supplier.id, id);
    ElMessage.success("联系人已移除");
  } catch { /* cancelled */ }
}
</script>

<template>
  <div>
    <PageHeading eyebrow="SUPPLIER CONTACTS / 联系人" title="联系人" description="维护本企业的业务联系人。">
      <el-button type="primary" :disabled="store.activeSupplier?.submissionStatus === 'pending'" @click="openContact()"><el-icon><Plus /></el-icon> 新增联系人</el-button>
    </PageHeading>
    <section class="surface contacts-panel">
      <el-table :data="store.activeSupplier?.contacts || []" empty-text="暂无联系人">
        <el-table-column prop="name" label="姓名" min-width="100" />
        <el-table-column prop="department" label="部门" min-width="100" />
        <el-table-column prop="position" label="职务" min-width="100" />
        <el-table-column prop="mobile" label="手机号码" min-width="130" />
        <el-table-column prop="email" label="电子邮箱" min-width="180" />
        <el-table-column label="类型" width="110"><template #default="{ row }"><el-tag v-if="row.primary" size="small" type="primary" effect="plain">主要联系人</el-tag><span v-else class="muted">普通</span></template></el-table-column>
        <el-table-column label="操作" width="145"><template #default="{ row }"><el-button link type="primary" :disabled="store.activeSupplier?.submissionStatus === 'pending'" @click="openContact(row)">编辑</el-button><el-button link type="danger" :disabled="store.activeSupplier?.submissionStatus === 'pending'" @click="deleteContact(row.id)">移除</el-button></template></el-table-column>
      </el-table>
    </section>
    <el-dialog v-model="contactOpen" :title="editingContactId ? '编辑联系人' : '新增联系人'" width="520px">
      <el-form label-position="top" class="form-grid">
        <el-form-item label="姓名" required><el-input v-model="form.name" /></el-form-item>
        <el-form-item label="手机号码" required><el-input v-model="form.mobile" /></el-form-item>
        <el-form-item label="部门"><el-input v-model="form.department" /></el-form-item>
        <el-form-item label="职务"><el-input v-model="form.position" /></el-form-item>
        <el-form-item class="span-two" label="电子邮箱"><el-input v-model="form.email" /></el-form-item>
        <el-form-item class="span-two"><el-checkbox v-model="form.primary">设为主要联系人</el-checkbox></el-form-item>
      </el-form>
      <template #footer><el-button @click="contactOpen = false">取消</el-button><el-button type="primary" @click="saveContact">保存联系人</el-button></template>
    </el-dialog>
  </div>
</template>

<style scoped>
.contacts-panel { padding: 18px 20px; }
</style>
