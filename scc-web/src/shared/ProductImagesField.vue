<script setup lang="ts">
import { ref } from "vue";
import { ElMessage } from "element-plus";
import type { UploadFile } from "element-plus";
import type { ProductImage } from "@/domain/products";

const props = defineProps<{ modelValue: ProductImage[] }>();
const emit = defineEmits<{ "update:modelValue": [value: ProductImage[]] }>();
const busy = ref(false);

function compress(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      const render = (maxEdge: number, quality: number) => {
        const canvas = document.createElement("canvas");
        const ratio = Math.min(1, maxEdge / Math.max(image.naturalWidth, image.naturalHeight));
        canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
        const context = canvas.getContext("2d");
        if (!context) throw new Error("无法处理图片");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL("image/jpeg", quality);
      };
      let dataUrl: string;
      try {
        dataUrl = render(1200, 0.78);
        if (dataUrl.length > 220_000) dataUrl = render(900, 0.65);
        if (dataUrl.length > 220_000) dataUrl = render(700, 0.55);
      } catch (error) { reject(error); return; }
      if (dataUrl.length > 220_000) { reject(new Error("图片处理后仍过大，请换一张图片")); return; }
      resolve(dataUrl);
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("无法读取该图片")); };
    image.src = url;
  });
}

async function add(upload: UploadFile) {
  const file = upload.raw;
  if (!file) return;
  if (busy.value) { ElMessage.warning("请等待上一张图片处理完成"); return; }
  if (props.modelValue.length >= 5) { ElMessage.warning("每个商品最多上传 5 张图片"); return; }
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { ElMessage.warning("请上传 JPG、PNG 或 WebP 图片"); return; }
  if (file.size > 10 * 1024 * 1024) { ElMessage.warning("单张原图不能超过 10 MB"); return; }
  busy.value = true;
  try {
    const dataUrl = await compress(file);
    emit("update:modelValue", [...props.modelValue, { id: crypto.randomUUID(), name: file.name, dataUrl }]);
  } catch (error) { ElMessage.warning((error as Error).message); }
  finally { busy.value = false; }
}

function remove(index: number) { emit("update:modelValue", props.modelValue.filter((_, position) => position !== index)); }
function makeMain(index: number) {
  if (!index) return;
  const next = [...props.modelValue];
  next.unshift(next.splice(index, 1)[0]);
  emit("update:modelValue", next);
}
</script>

<template>
  <div class="product-images-field">
    <div class="image-grid">
      <div v-for="(item, index) in modelValue" :key="item.id" class="image-item">
        <el-image :src="item.dataUrl" :preview-src-list="modelValue.map(image => image.dataUrl)" :initial-index="index" fit="cover" class="image-preview" />
        <span v-if="index === 0" class="main-badge">主图</span>
        <div class="image-actions"><el-button v-if="index > 0" link type="primary" @click="makeMain(index)">设为主图</el-button><el-button link type="danger" @click="remove(index)">删除</el-button></div>
      </div>
      <el-upload v-if="modelValue.length < 5" action="#" :auto-upload="false" :show-file-list="false" accept="image/jpeg,image/png,image/webp" :on-change="add" class="image-add"><span class="plus">＋</span><span>{{ busy ? '处理中' : '上传图片' }}</span></el-upload>
    </div>
    <small class="muted">{{ modelValue.length }}/5 张；支持 JPG、PNG、WebP，单张原图不超过 10 MB。首张为主图，演示数据会压缩后存于本地浏览器。</small>
  </div>
</template>

<style scoped>
.product-images-field{width:100%}.image-grid{display:flex;flex-wrap:wrap;gap:12px}.image-item,.image-add{position:relative;width:112px;height:140px;border:1px solid #dce3e9;border-radius:8px;overflow:hidden;background:#f7f9fb}.image-preview{display:block;width:100%;height:106px}.main-badge{position:absolute;top:5px;left:5px;background:#009b8e;color:#fff;border-radius:3px;padding:2px 6px;font-size:11px}.image-actions{height:33px;display:flex;justify-content:center;align-items:center;gap:2px}.image-actions :deep(.el-button){font-size:11px;padding:0}.image-add :deep(.el-upload){width:100%;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#728398;font-size:12px}.plus{font-size:27px;line-height:1.2}.muted{display:block;margin-top:8px;color:#8190a0;font-size:12px}
</style>
