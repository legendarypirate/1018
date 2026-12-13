const db = require("../models");
const Good = db.goods;
const User = db.users;
const Delivery = db.deliveries;
const DeliveryItem = db.delivery_items;
const Op = db.Sequelize.Op;
const deliveryStock = require("./deliveryStock.service");
const { summaryFromNamedLines } = require("../utils/deliveryGoodsSummary");

/** Excel import always creates deliveries as status 1 (Шинэ). */
const IMPORT_DELIVERY_STATUS = 1;

function normalizeIncomingDeliveries(deliveries) {
  return (deliveries || []).map((raw) => {
    const base = {
      merchantName: String(raw.merchantName || "").trim(),
      phone: String(raw.phone ?? "").trim(),
      address: String(raw.address ?? "").trim(),
      price: raw.price,
      comment: String(raw.comment ?? "").trim(),
      district: raw.district,
      items: [],
    };

    if (Array.isArray(raw.items) && raw.items.length > 0) {
      base.items = raw.items
        .map((it) => ({
          goodName: String(it.goodName || it.name || "").trim(),
          quantity: parseInt(it.quantity ?? it.goodCount ?? it.number, 10),
        }))
        .filter((it) => it.goodName && Number.isFinite(it.quantity) && it.quantity > 0);
      return base;
    }

    const goodName = String(raw.goodName || raw.goods || "").trim();
    const qtyRaw = raw.goodCount ?? raw.quantity ?? raw.number;
    if (goodName && qtyRaw != null && String(qtyRaw).trim() !== "") {
      const quantity = parseInt(qtyRaw, 10);
      if (Number.isFinite(quantity) && quantity > 0) {
        base.items.push({ goodName, quantity });
      }
    }
    return base;
  });
}

function resolveImportDistrict(item) {
  const DISTRICT_NAME_TO_ID = {
    баянзүрх: 1,
    bayanzurkh: 1,
    "хан уул": 2,
    "хан-уул": 2,
    хануул: 2,
    "khan uul": 2,
    "khan-uul": 2,
    khanuul: 2,
    сүхбаатар: 3,
    sukhbaatar: 3,
    чингэлтэй: 4,
    chingeltei: 4,
    сонгинохайрхан: 5,
    songinokhairkhan: 5,
    баянгол: 6,
    bayangol: 6,
    "орон нутаг": 7,
    ороннутаг: 7,
    "oron nutag": 7,
    oronnutag: 7,
    rural: 7,
  };

  const raw = item.district ?? item.dist_id ?? "";
  const text = String(raw).trim();
  if (!text) {
    return { dist_id: 7, is_rural: true };
  }

  const asNum = Number(text);
  if (Number.isInteger(asNum) && asNum >= 1 && asNum <= 7) {
    return { dist_id: asNum, is_rural: asNum === 7 };
  }

  const key = text
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const compact = key.replace(/ /g, "");
  const distId = DISTRICT_NAME_TO_ID[key] || DISTRICT_NAME_TO_ID[compact] || 7;
  return { dist_id: distId, is_rural: distId === 7 };
}

async function prepareImport(deliveries) {
  const errors = [];
  const missingGoodNames = new Set();
  const prepared = [];
  const needByGoodId = {};

  const normalized = normalizeIncomingDeliveries(deliveries);

  for (let i = 0; i < normalized.length; i++) {
    const rowNum = i + 1;
    const item = normalized[i];
    const merchantName = item.merchantName;
    const phone = item.phone;
    const address = item.address;
    const price = parseFloat(item.price);
    const items = item.items || [];

    if (!merchantName) {
      errors.push(`Хүргэлт ${rowNum}: Дэлгүүрийн нэр хоосон байна`);
      continue;
    }
    if (!phone) {
      errors.push(`Хүргэлт ${rowNum}: Утас хоосон байна`);
      continue;
    }
    if (!address) {
      errors.push(`Хүргэлт ${rowNum}: Хаяг хоосон байна`);
      continue;
    }
    if (!Number.isFinite(price) || price < 0) {
      errors.push(`Хүргэлт ${rowNum}: Үнэ буруу байна`);
      continue;
    }

    const merchant = await User.findOne({ where: { username: merchantName } });
    if (!merchant) {
      errors.push(`Хүргэлт ${rowNum}: Дэлгүүр олдсонгүй — "${merchantName}"`);
      continue;
    }

    const resolvedItems = [];
    for (let j = 0; j < items.length; j++) {
      const line = items[j];
      const goodName = line.goodName;
      const quantity = line.quantity;
      const lineRef = items.length > 1 ? `, бараа ${j + 1}` : "";

      const good = await Good.findOne({
        where: {
          merchant_id: merchant.id,
          name: { [Op.iLike]: goodName },
        },
      });

      if (!good) {
        missingGoodNames.add(goodName);
        errors.push(`Хүргэлт ${rowNum}${lineRef}: Бараа олдсонгүй — "${goodName}"`);
        continue;
      }

      resolvedItems.push({ good, quantity, goodName });
      needByGoodId[good.id] = (needByGoodId[good.id] || 0) + quantity;
    }

    prepared.push({
      merchant,
      phone,
      address,
      price,
      comment: item.comment,
      status: IMPORT_DELIVERY_STATUS,
      district: resolveImportDistrict(item),
      items: resolvedItems,
    });
  }

  if (errors.length === 0) {
    for (const [goodId, need] of Object.entries(needByGoodId)) {
      const good = await Good.findByPk(goodId);
      if (!good) continue;
      const currentStock = good.stock || 0;
      if (currentStock < need) {
        errors.push(
          `"${good.name}" — агуулахын үлдэгдэл хүрэлцэхгүй (Үлдэгдэл: ${currentStock}, Нийт хүсэлт: ${need})`,
        );
      }
    }
  }

  return {
    errors,
    prepared,
    missingGoodNames: Array.from(missingGoodNames).sort((a, b) =>
      a.localeCompare(b, "mn"),
    ),
  };
}

async function commitImport(prepared, { generateDeliveryId, transaction: t }) {
  const importDate = new Date();
  const importDateOnly = [
    importDate.getFullYear(),
    String(importDate.getMonth() + 1).padStart(2, "0"),
    String(importDate.getDate()).padStart(2, "0"),
  ].join("-");

  const results = [];

  for (const row of prepared) {
    const delivery_id = await generateDeliveryId();

    const delivery = await Delivery.create(
      {
        delivery_id,
        merchant_id: row.merchant.id,
        phone: row.phone,
        address: row.address,
        dist_id: row.district.dist_id,
        is_rural: row.district.is_rural,
        price: row.price,
        comment: row.comment,
        status: row.status,
        driver_id: row.status === 2 ? 0 : null,
        delivery_date: importDateOnly,
        createdAt: importDate,
        updatedAt: importDate,
      },
      { transaction: t },
    );

    await db.histories.create(
      {
        merchant_id: row.merchant.id,
        delivery_id: delivery.id,
        driver_id: null,
        status: row.status,
      },
      { transaction: t },
    );

    for (const line of row.items) {
      await DeliveryItem.create(
        {
          delivery_id: delivery.id,
          good_id: line.good.id,
          quantity: line.quantity,
        },
        { transaction: t },
      );

      const good = await Good.findByPk(line.good.id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (!good || (good.stock || 0) < line.quantity) {
        const err = new Error(`"${line.goodName}" — агуулахын үлдэгдэл хүрэлцэхгүй`);
        err.statusCode = 400;
        throw err;
      }

      const stockAfter = good.stock - line.quantity;
      const inDeliveryAfter = (good.in_delivery || 0) + line.quantity;
      const deliveredAfter = Number(good.delivered) || 0;

      await good.update(
        { stock: stockAfter, in_delivery: inDeliveryAfter },
        { transaction: t },
      );

      await deliveryStock.recordGoodHistory(
        {
          goodId: line.good.id,
          type: 3,
          amount: line.quantity,
          deliveryId: delivery.id,
          comment: `Excel импорт (Delivery ID: ${delivery.delivery_id})`,
          stockAfter,
          inDeliveryAfter,
          deliveredAfter,
          deliveryStatus: row.status,
        },
        t,
      );
    }

    const sum = summaryFromNamedLines(
      row.items.map((line) => ({
        name: line.goodName || line.good?.name,
        quantity: line.quantity,
      })),
    );
    if (sum.goods) {
      await delivery.update(
        { goods: sum.goods, number: sum.number },
        { transaction: t },
      );
    }

    results.push(delivery);
  }

  return results;
}

module.exports = {
  normalizeIncomingDeliveries,
  prepareImport,
  commitImport,
};
