/** Local, deterministic examples for the supplier query prototype. Real values belong to PSI. */
export interface InventoryPosition {
  productCode: string;
  warehouseId: string;
  store: string;
  warehouse: string;
  available: number;
  locked: number;
  inTransit: number;
  updatedAt: string;
}

export interface SalesDay {
  productCode: string;
  day: string;
  store: string;
  channel: "POS零售" | "团购" | "提货券";
  soldQuantity: number;
  returnedQuantity: number;
  salesAmount: number;
  returnAmount: number;
}

export const inventoryAsOf = "2026-11-30 18:00";
export const inventoryPositions: InventoryPosition[] = [
  { productCode: "1100500477", warehouseId: "WH-ZJG", store: "紫金港求是生活店", warehouse: "紫金港门店仓", available: 48, locked: 3, inTransit: 12, updatedAt: inventoryAsOf },
  { productCode: "1100500477", warehouseId: "WH-YQ", store: "玉泉求是生活店", warehouse: "玉泉门店仓", available: 22, locked: 1, inTransit: 0, updatedAt: inventoryAsOf },
  { productCode: "1100500476", warehouseId: "WH-ZJG", store: "紫金港求是生活店", warehouse: "紫金港门店仓", available: 36, locked: 2, inTransit: 8, updatedAt: inventoryAsOf },
  { productCode: "1100500475", warehouseId: "WH-YQ", store: "玉泉求是生活店", warehouse: "玉泉门店仓", available: 67, locked: 0, inTransit: 0, updatedAt: inventoryAsOf },
  { productCode: "3900100044", warehouseId: "WH-XX", store: "西溪求是生活店", warehouse: "西溪门店仓", available: 8, locked: 1, inTransit: 2, updatedAt: inventoryAsOf },
  { productCode: "6800200372", warehouseId: "WH-ZJG", store: "紫金港求是生活店", warehouse: "紫金港门店仓", available: 19, locked: 0, inTransit: 6, updatedAt: inventoryAsOf },
  { productCode: "2200101082", warehouseId: "WH-ZJG", store: "紫金港求是生活店", warehouse: "紫金港门店仓", available: 41, locked: 4, inTransit: 10, updatedAt: inventoryAsOf },
  { productCode: "2200101082", warehouseId: "WH-XX", store: "西溪求是生活店", warehouse: "西溪门店仓", available: 27, locked: 2, inTransit: 0, updatedAt: inventoryAsOf },
  { productCode: "0600100001", warehouseId: "WH-ZJG", store: "紫金港求是生活店", warehouse: "紫金港门店仓", available: 112, locked: 8, inTransit: 30, updatedAt: inventoryAsOf },
  { productCode: "0600100001", warehouseId: "WH-YQ", store: "玉泉求是生活店", warehouse: "玉泉门店仓", available: 85, locked: 5, inTransit: 24, updatedAt: inventoryAsOf },
  { productCode: "0600100001", warehouseId: "WH-XX", store: "西溪求是生活店", warehouse: "西溪门店仓", available: 66, locked: 3, inTransit: 12, updatedAt: inventoryAsOf },
  { productCode: "0600400002", warehouseId: "WH-XX", store: "西溪求是生活店", warehouse: "西溪门店仓", available: 54, locked: 6, inTransit: 18, updatedAt: inventoryAsOf }
];

const stores = ["紫金港求是生活店", "玉泉求是生活店", "西溪求是生活店"];
const salesSeeds = [
  { code: "1100500477", price: 5.9, base: 14 },
  { code: "1100500476", price: 4.5, base: 11 },
  { code: "1100500475", price: 2.9, base: 17 },
  { code: "3900100044", price: 299, base: 2 },
  { code: "6800200372", price: 62, base: 5 },
  { code: "2200101082", price: 18.8, base: 13 },
  { code: "0600100001", price: 3, base: 34 },
  { code: "0600400002", price: 12.8, base: 16 }
];

export const salesDays: SalesDay[] = salesSeeds.flatMap((item, productIndex) =>
  Array.from({ length: 30 }, (_, dayIndex) => {
    const day = `2026-11-${String(dayIndex + 1).padStart(2, "0")}`;
    const store = stores[(dayIndex + productIndex) % stores.length];
    const channel: SalesDay["channel"] = dayIndex % 11 === 0 ? "团购" : dayIndex % 17 === 0 ? "提货券" : "POS零售";
    const soldQuantity = item.base + ((dayIndex * 7 + productIndex * 3) % 9) + (channel === "团购" ? 8 : 0);
    const returnedQuantity = dayIndex % 13 === productIndex % 13 ? Math.min(2, soldQuantity) : 0;
    return { productCode: item.code, day, store, channel, soldQuantity, returnedQuantity,
      salesAmount: Number((soldQuantity * item.price).toFixed(2)), returnAmount: Number((returnedQuantity * item.price).toFixed(2)) };
  })
);

export const salesChannels: SalesDay["channel"][] = ["POS零售", "团购", "提货券"];

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const quote = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`;
  const body = "\ufeff" + rows.map(row => row.map(quote).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url; link.download = filename; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
