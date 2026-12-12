const fs = require("fs");
const path = require("path");
const cloudinary = require("../config/cloudinary");
const db = require("../models");
const Good = db.goods;
const Op = db.Sequelize.Op;
const User = db.users;
const Ware = db.wares;
const deliveryStock = require("../services/deliveryStock.service");
const moment = require("moment-timezone");
const { TIMEZONE, ubDayRange, isYmd } = require("../utils/timezone");

async function findGoodWithRelations(id) {
  return Good.findByPk(id, {
    include: [
      { model: User, as: "merchant", attributes: ["id", "username"] },
      { model: Ware, as: "ware", attributes: ["id", "name"] },
    ],
  });
}

function normalizeGoodName(name) {
  return String(name || "").trim();
}

/** Same merchant, same name (case-insensitive, trimmed) — used by create/update/import. */
async function findGoodByMerchantAndName(merchantId, name, excludeId = null) {
  const normalized = normalizeGoodName(name);
  const parsedMerchantId = parseInt(merchantId, 10);
  if (!normalized || Number.isNaN(parsedMerchantId)) return null;

  const where = {
    merchant_id: parsedMerchantId,
    [Op.and]: [
      db.sequelize.where(
        db.sequelize.fn("lower", db.sequelize.fn("trim", db.sequelize.col("name"))),
        normalized.toLowerCase(),
      ),
    ],
  };
  if (excludeId != null) {
    where.id = { [Op.ne]: excludeId };
  }
  return Good.findOne({ where });
}

// Create and Save a new Categories
exports.create = async (req, res) => {
  // Validate request
  if (!req.body.name) {
    res.status(400).send({
      message: "Content can not be empty!"
    });
    return;
  }

  const price = Number(req.body.price);
  if (req.body.price === undefined || req.body.price === null || req.body.price === "" || Number.isNaN(price) || price < 0) {
    res.status(400).send({
      success: false,
      message: "Барааны үнэ оруулна уу",
    });
    return;
  }

  const name = normalizeGoodName(req.body.name);
  if (!name) {
    return res.status(400).json({
      success: false,
      message: "Барааны нэр оруулна уу",
    });
  }

  const merchantId = parseInt(req.body.merchant_id, 10);
  if (Number.isNaN(merchantId)) {
    return res.status(400).json({
      success: false,
      message: "Дэлгүүрийн мэдээлэл буруу байна",
    });
  }

  try {
    const existing = await findGoodByMerchantAndName(merchantId, name);
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Ижил нэртэй бараа аль хэдийн бүртгэгдсэн байна — "${existing.name}"`,
      });
    }

    const good = {
      name,
      ware_id: req.body.ware_id,
      merchant_id: merchantId,
      stock: req.body.stock || 0,
      in_delivery: 0,
      delivered: 0,
      price,
    };

    const row = await Good.create(good);
    const data = await findGoodWithRelations(row.id);
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message || "Some error occurred while creating the Banner.",
    });
  }
};

// Retrieve all Categories from the database.

exports.findAll = async (req, res) => {
  const rawMerchantId = req.query.merchant_id ?? req.query.user_id;

  let condition;
  if (rawMerchantId != null && rawMerchantId !== "") {
    const merchantId = parseInt(rawMerchantId, 10);
    if (Number.isNaN(merchantId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid merchant_id",
      });
    }
    condition = { merchant_id: merchantId };
  }

  try {
    const data = await Good.findAll({
      where: condition,
      include: [
        {
          model: User,
          as: "merchant",
          attributes: ["id", "username"],
        },
        {
          model: Ware,
          as: "ware",
          attributes: ["id", "name"],
        },
      ],
      order: [["name", "ASC"]],
    });

    // Live Хүргэлтэнд = goods reserved by every active delivery.
    // New (1) and postponed (6) deliveries must remain in this bucket too.
    const goodIds = data.map((g) => g.id);
    const inDeliveryByGood = {};
    if (goodIds.length > 0) {
      const rows = await db.sequelize.query(
        `
        SELECT di.good_id AS good_id,
               COALESCE(SUM(di.quantity), 0)::int AS qty
        FROM delivery_items di
        INNER JOIN deliveries d ON d.id = di.delivery_id
        WHERE di.good_id IN (:goodIds)
          AND d.status IN (:activeDeliveryStatuses)
          AND (d.is_deleted = false OR d.is_deleted IS NULL)
        GROUP BY di.good_id
        `,
        {
          replacements: {
            goodIds,
            activeDeliveryStatuses: deliveryStock.ACTIVE_DELIVERY_STATUSES,
          },
          type: db.Sequelize.QueryTypes.SELECT,
        }
      );
      for (const row of rows) {
        inDeliveryByGood[row.good_id] = Number(row.qty) || 0;
      }
    }

    const result = await Promise.all(data.map(async (g) => {
      const json = g.toJSON();
      const liveInDelivery = inDeliveryByGood[g.id] ?? 0;
      json.in_delivery = liveInDelivery;
      // Repair the stored counter before responding so later stock movements
      // start from the same balance displayed to the user.
      if (Number(g.in_delivery) !== liveInDelivery) {
        await Good.update(
          { in_delivery: liveInDelivery },
          { where: { id: g.id } }
        );
      }
      return json;
    }));

    res.json({
      success: true,
      data: result,
      count: result.length,
    });
  } catch (err) {
    console.error("[good.findAll] error:", err.message);
    res.status(500).json({
      success: false,
      message: err.message || "Some error occurred while retrieving goods.",
    });
  }
};

  // Update stock only, add or deduct based on type
exports.updateStock = async (req, res) => {
  const id = req.params.id;
  const { type, amount } = req.body;  // expect type: 1 or 2, quantity: number

  if (typeof type !== 'number' || (type !== 1 && type !== 2)) {
    return res.status(400).send({ message: "Invalid or missing 'type'. Must be 1 (Orlogo) or 2 (Zarlaga)." });
  }
  if (typeof amount !== 'number' || amount <= 0) {
    return res.status(400).send({ message: "Invalid or missing 'quantity'. Must be a positive number." });
  }

  const t = await db.sequelize.transaction();

  try {
    const good = await Good.findByPk(id, { transaction: t });  // adjust to your ORM
    if (!good) {
      await t.rollback();
      return res.status(404).send({ message: `Good with id=${id} not found.` });
    }

    const userId = req.user?.id || null; // Get user ID from token if available

    if (type === 1) {
      // Orlogo: add quantity
      good.stock += amount;
    } else if (type === 2) {
      // Zarlaga: deduct quantity
      good.stock -= amount;
    }

    await good.save({ transaction: t });

    await deliveryStock.recordGoodHistory(
      {
        goodId: id,
        type,
        amount,
        userId,
        comment: type === 1 ? "Админ орлогодсон" : "Админ зарлагадсан",
        stockAfter: Number(good.stock) || 0,
        inDeliveryAfter: Number(good.in_delivery) || 0,
        deliveredAfter: Number(good.delivered) || 0,
      },
      t
    );

    await t.commit();

    res.send({ success: true, message: "Stock updated successfully.", data: good });
  } catch (error) {
    await t.rollback();
    console.error(error);
    res.status(500).send({ message: "Error updating stock.", error });
  }
};

/**
 * Daily sales: quantity per good delivered on a calendar day (Asia/Ulaanbaatar).
 * Query: date=YYYY-MM-DD (default today), optional merchant_id
 */
exports.getSalesReport = async (req, res) => {
  const dateParam = String(req.query.date || "").trim();
  const rawMerchantId = req.query.merchant_id;

  const dateStr = isYmd(dateParam)
    ? dateParam
    : moment.tz(TIMEZONE).format("YYYY-MM-DD");
  const { start, end } = ubDayRange(dateStr, dateStr);

  const replacements = { start, end };
  let merchantSql = "";
  if (rawMerchantId != null && rawMerchantId !== "") {
    const merchantId = parseInt(rawMerchantId, 10);
    if (Number.isNaN(merchantId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid merchant_id",
      });
    }
    replacements.merchantId = merchantId;
    merchantSql = "AND g.merchant_id = :merchantId";
  }

  try {
    const rows = await db.sequelize.query(
      `
      SELECT
        g.id AS good_id,
        g.name AS good_name,
        g.price AS price,
        w.name AS ware_name,
        COALESCE(SUM(gh.amount), 0)::int AS quantity_sold
      FROM good_histories gh
      INNER JOIN goods g ON g.id = gh.good_id
      LEFT JOIN wares w ON w.id = g.ware_id
      INNER JOIN deliveries d ON d.id = gh.delivery_id
      WHERE gh.type = 5
        AND (d.is_deleted = false OR d.is_deleted IS NULL)
        AND d.status = 3
        AND COALESCE(d.delivered_at, gh."createdAt") >= :start
        AND COALESCE(d.delivered_at, gh."createdAt") <= :end
        ${merchantSql}
      GROUP BY g.id, g.name, g.price, w.name
      HAVING COALESCE(SUM(gh.amount), 0) > 0
      ORDER BY quantity_sold DESC, g.name ASC
      `,
      {
        replacements,
        type: db.Sequelize.QueryTypes.SELECT,
      },
    );

    const data = rows.map((row) => {
      const qty = Number(row.quantity_sold) || 0;
      const price = Number(row.price) || 0;
      return {
        good_id: row.good_id,
        name: row.good_name,
        ware_name: row.ware_name,
        price,
        quantity_sold: qty,
        line_total: qty * price,
      };
    });

    const totals = data.reduce(
      (acc, row) => {
        acc.quantity_sold += row.quantity_sold;
        acc.line_total += row.line_total;
        return acc;
      },
      { quantity_sold: 0, line_total: 0 },
    );

    res.json({
      success: true,
      data,
      meta: {
        date: dateStr,
        totals,
        item_count: data.length,
      },
    });
  } catch (error) {
    console.error("getSalesReport error:", error);
    res.status(500).json({
      success: false,
      message: "Барааны тайлан ачааллахад алдаа гарлаа",
      error: error.message,
    });
  }
};

// Get good transaction history (paginated + filterable)
exports.getHistory = async (req, res) => {
  const goodId = req.params.id;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, parseInt(req.query.pageSize, 10) || 25)
  );
  const filter = String(req.query.filter || "all").trim();
  const phone = String(req.query.phone || "").trim();

  try {
    const where = { good_id: goodId };

    if (filter === "create") {
      where.type = 3;
    } else if (filter === "return") {
      where.type = 4;
    } else if (filter === "delivered") {
      where.type = 5;
    } else if (filter === "admin") {
      where.type = { [Op.in]: [1, 2] };
    } else if (filter === "deleted") {
      where[Op.or] = [
        { comment: { [Op.iLike]: "%устгасан%" } },
        { comment: { [Op.iLike]: "%устгагдсан%" } },
        { "$delivery.is_deleted$": true },
      ];
    }

    const deliveryWhere = phone
      ? { phone: { [Op.iLike]: `%${phone}%` } }
      : undefined;

    const { rows, count } = await db.good_histories.findAndCountAll({
      where,
      include: [
        {
          model: db.users,
          as: "user",
          attributes: ["id", "username"],
          required: false,
        },
        {
          model: db.deliveries,
          as: "delivery",
          attributes: [
            "id",
            "delivery_id",
            "phone",
            "address",
            "status",
            "is_deleted",
          ],
          required: Boolean(phone),
          where: deliveryWhere,
          include: [
            {
              model: db.statuses,
              as: "status_name",
              attributes: ["id", "status", "color"],
              required: false,
            },
            {
              model: db.users,
              as: "driver",
              attributes: ["id", "username"],
              required: false,
            },
            {
              model: db.users,
              as: "merchant",
              attributes: ["id", "username"],
              required: false,
            },
          ],
        },
      ],
      order: [["createdAt", "DESC"]],
      limit: pageSize,
      offset: (page - 1) * pageSize,
      distinct: true,
      subQuery: false,
    });

    res.json({
      success: true,
      data: rows,
      pagination: {
        page,
        pageSize,
        total: count,
        totalPages: Math.max(1, Math.ceil(count / pageSize) || 1),
      },
    });
  } catch (error) {
    console.error("Error fetching good history:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching good history",
      error: error.message,
    });
  }
};



/**
 * List deliveries that include this good, filtered by stock bucket.
 * type=stock       → all deliveries that include this good (informational)
 * type=in_delivery → active status (1/2/6) deliveries that carry this good
 * type=delivered   → successfully delivered (status 3)
 */
exports.getDeliveriesByStockType = async (req, res) => {
  const goodId = parseInt(req.params.id, 10);
  const type = String(req.query.type || "").trim();

  if (Number.isNaN(goodId)) {
    return res.status(400).json({ success: false, message: "Invalid good id" });
  }

  if (!["stock", "in_delivery", "delivered"].includes(type)) {
    return res.status(400).json({
      success: false,
      message: "type must be stock, in_delivery, or delivered",
    });
  }

  const notDeleted = {
    [Op.or]: [{ is_deleted: false }, { is_deleted: null }],
  };

  const deliveryInclude = (statusWhere = {}) => ({
    model: db.deliveries,
    as: "delivery",
    required: true,
    where: {
      ...notDeleted,
      ...statusWhere,
    },
    include: [
      {
        model: User,
        as: "merchant",
        attributes: ["id", "username"],
        required: false,
      },
      {
        model: User,
        as: "driver",
        attributes: ["id", "username"],
        required: false,
      },
      {
        model: db.statuses,
        as: "status_name",
        attributes: ["id", "status", "color"],
        required: false,
      },
    ],
  });

  try {
    const good = await Good.findByPk(goodId, {
      attributes: ["id", "name", "stock", "in_delivery", "delivered"],
    });
    if (!good) {
      return res.status(404).json({ success: false, message: "Good not found" });
    }

    let statusWhere = {};
    if (type === "delivered") {
      statusWhere = { status: 3 };
    } else if (type === "in_delivery") {
      statusWhere = {
        status: { [Op.in]: deliveryStock.ACTIVE_DELIVERY_STATUSES },
      };
    }

    const items = await db.delivery_items.findAll({
      where: { good_id: goodId },
      include: [deliveryInclude(statusWhere)],
      order: [["id", "DESC"]],
    });

    const data = items.map((item) => {
      const d = item.delivery;
      const json = d ? d.toJSON() : {};
      return {
        id: json.id,
        delivery_id: json.delivery_id,
        phone: json.phone,
        address: json.address,
        status: json.status,
        price: json.price,
        delivery_date: json.delivery_date,
        createdAt: json.createdAt,
        delivered_at: json.delivered_at,
        quantity: item.quantity,
        merchant: json.merchant || null,
        driver: json.driver || null,
        status_name: json.status_name || null,
      };
    });

    const totalQuantity = data.reduce(
      (sum, row) => sum + (Number(row.quantity) || 0),
      0
    );

    // Repair any stale stored counter from the active-delivery total.
    if (type === "in_delivery" && Number(good.in_delivery) !== totalQuantity) {
      await good.update({ in_delivery: totalQuantity });
    }

    res.json({
      success: true,
      data,
      meta: {
        good: {
          id: good.id,
          name: good.name,
          stock: good.stock,
          in_delivery: type === "in_delivery" ? totalQuantity : good.in_delivery,
          delivered: good.delivered,
        },
        type,
        total_quantity: totalQuantity,
        count: data.length,
      },
    });
  } catch (error) {
    console.error("Error fetching good deliveries:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching good deliveries",
      error: error.message,
    });
  }
};

// Find a single Categories with an id
exports.findOne = (req, res) => {
  const id = req.params.id;

  category.findByPk(id)
    .then(data => {
      if (data) {
        res.send(data);
      } else {
        res.status(404).send({
          message: `Cannot find category with id=${id}.`
        });
      }
    })
    .catch(err => {
      res.status(500).send({
        message: "Error retrieving category with id=" + id
      });
    });
};

// Update a good's price (and optional name) by id
exports.update = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (Number.isNaN(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid good id",
    });
  }

  const updateData = {};

  if (req.body.price !== undefined) {
    const price = Number(req.body.price);
    if (
      req.body.price === null ||
      req.body.price === "" ||
      Number.isNaN(price) ||
      price < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Барааны үнэ оруулна уу",
      });
    }
    updateData.price = price;
  }

  if (req.body.name !== undefined) {
    const name = String(req.body.name || "").trim();
    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Барааны нэр оруулна уу",
      });
    }
    updateData.name = name;
  }

  if (req.body.image_url !== undefined) {
    const raw = req.body.image_url;
    updateData.image_url =
      raw === null || raw === "" || raw === false ? null : String(raw).trim();
  }

  if (Object.keys(updateData).length === 0) {
    return res.status(400).json({
      success: false,
      message: "Шинэчлэх өгөгдөл оруулна уу",
    });
  }

  try {
    const good = await Good.findByPk(id);
    if (!good) {
      return res.status(404).json({
        success: false,
        message: "Бараа олдсонгүй",
      });
    }

    if (updateData.name !== undefined) {
      const duplicate = await findGoodByMerchantAndName(
        good.merchant_id,
        updateData.name,
        good.id,
      );
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: `Ижил нэртэй бараа аль хэдийн бүртгэгдсэн байна — "${duplicate.name}"`,
        });
      }
    }

    const role = Number(req.user?.role ?? req.user?.role_id);
    const userId = Number(req.user?.id ?? req.user?.user_id);
    if (role === 2) {
      if (!Number.isFinite(userId) || Number(good.merchant_id) !== userId) {
        return res.status(403).json({
          success: false,
          message: "Энэ барааг засах эрхгүй байна",
        });
      }
    }

    await good.update(updateData);

    const updated = await Good.findByPk(id, {
      include: [
        {
          model: User,
          as: "merchant",
          attributes: ["id", "username"],
        },
        {
          model: Ware,
          as: "ware",
          attributes: ["id", "name"],
        },
      ],
    });

    res.json({
      success: true,
      message: "Бараа амжилттай шинэчлэгдлээ",
      data: updated,
    });
  } catch (err) {
    console.error("[good.update] error:", err.message);
    res.status(500).json({
      success: false,
      message: "Error updating good with id=" + id,
      error: err.message,
    });
  }
};


exports.infoupdate = (req, res) => {
  const id = req.params.id;

  // Validate request (ensure at least one field is provided)
  if (
    !req.body.lookfor &&
    !req.body.area &&
    !req.body.size &&
    !req.body.request
  ) {
    return res.status(400).json({
      success: false,
      message: "Request body cannot be empty. At least one field is required.",
    });
  }

  // Prepare the data for updating
  const updateData = {
 
    lookfor: req.body.lookfor || null,
    area: req.body.area || null,
    size: req.body.size || null,
    request: req.body.request || null,
  };
    console.log(updateData);
  // Update the category entry in the database
  category.update(updateData, { where: { id: id } })
    .then((num) => {
      if (num[0] === 1) {
        return category.findByPk(id); // Fetch the updated category
      } else {
        throw new Error("Category not found or no changes were made.");
      }
    })
    .then((updatedCategory) => {
      res.json({
        success: true,
        message: "Category was updated successfully.",
        data: updatedCategory,
      });
    })
    .catch((err) => {
      res.status(500).json({
        success: false,
        message: "Error updating category with id=" + id,
        error: err.message,
      });
    });
};


// Delete a category with the specified id in the request
exports.delete = (req, res) => {
  const id = req.params.id;

  Good.destroy({
    where: { id: id }
  })
    .then(num => {
      if (num == 1) {
        res.json({ success: true, message: "Category was deleted successfully!" });

      } else {
        res.send({
          message: `Cannot delete Categories with id=${id}. Maybe category was not found!`
        });
      }
    })
    .catch(err => {
      res.status(500).send({
        message: "Could not delete category with id=" + id
      });
    });
};

// Delete all Tutorials from the database.
const DEFAULT_IMPORT_WARE_NAME = "1018";

exports.uploadImage = async (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { image } = req.body;

  if (Number.isNaN(id)) {
    return res.status(400).json({ success: false, message: "Invalid good id" });
  }
  if (!image || typeof image !== "string") {
    return res.status(400).json({ success: false, message: "No base64 image provided" });
  }

  let tempPath;
  try {
    const good = await Good.findByPk(id);
    if (!good) {
      return res.status(404).json({ success: false, message: "Бараа олдсонгүй" });
    }

    const role = Number(req.user?.role ?? req.user?.role_id);
    const userId = Number(req.user?.id ?? req.user?.user_id);
    if (role === 2) {
      if (!Number.isFinite(userId) || Number(good.merchant_id) !== userId) {
        return res.status(403).json({
          success: false,
          message: "Энэ барааг засах эрхгүй байна",
        });
      }
    }

    const base64 = image.includes(",") ? image.split(",")[1] : image;
    const buffer = Buffer.from(base64, "base64");
    const tmpDir = path.join(__dirname, "../../tmp");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    tempPath = path.join(tmpDir, `good-${id}-${Date.now()}.jpg`);
    fs.writeFileSync(tempPath, buffer);

    const result = await cloudinary.uploader.upload(tempPath, {
      folder: "goods",
      transformation: [
        { width: 800, height: 800, crop: "limit" },
        { quality: "auto" },
        { fetch_format: "auto" },
      ],
    });

    good.image_url = result.secure_url;
    await good.save();

    const data = await findGoodWithRelations(good.id);
    return res.status(200).json({
      success: true,
      message: "Зураг хадгалагдлаа",
      image_url: result.secure_url,
      data,
    });
  } catch (err) {
    console.error("[good.uploadImage] error:", err.message);
    return res.status(500).json({
      success: false,
      message: err.message || "Зураг байршуулахад алдаа гарлаа",
    });
  } finally {
    if (tempPath && fs.existsSync(tempPath)) {
      try {
        fs.unlinkSync(tempPath);
      } catch (_) {
        /* ignore */
      }
    }
  }
};

exports.importExcelGoods = async (req, res) => {
  const items = req.body.goods ?? req.body.items;
  const rawMerchantId = req.body.merchant_id ?? req.user?.merchant_id ?? req.user?.id;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Импортлох өгөгдөл хоосон байна.",
      errors: ["Импортлох мөр олдсонгүй"],
    });
  }

  const merchantId = parseInt(rawMerchantId, 10);
  if (Number.isNaN(merchantId)) {
    return res.status(400).json({
      success: false,
      message: "Дэлгүүрийн мэдээлэл буруу байна",
      errors: ["Дэлгүүрийн мэдээлэл буруу байна"],
    });
  }

  try {
    const ware = await Ware.findOne({
      where: {
        [Op.and]: [
          db.sequelize.where(
            db.sequelize.fn("lower", db.sequelize.fn("trim", db.sequelize.col("name"))),
            DEFAULT_IMPORT_WARE_NAME.toLowerCase(),
          ),
        ],
      },
    });
    if (!ware) {
      return res.status(400).json({
        success: false,
        message: `Агуулах "${DEFAULT_IMPORT_WARE_NAME}" олдсонгүй`,
        errors: [`Агуулах "${DEFAULT_IMPORT_WARE_NAME}" олдсонгүй`],
      });
    }

    const errors = [];
    const prepared = [];
    const seenInFile = new Map();

    for (let i = 0; i < items.length; i++) {
      const row = items[i] || {};
      const excelRow = i + 2;
      const name = normalizeGoodName(row.name ?? row.good_name ?? row.goodName);
      const price = Number(row.price);
      const stock = Number(row.stock);

      if (!name) {
        errors.push(`${excelRow}-р мөр: Барааны нэр хоосон`);
        continue;
      }
      if (Number.isNaN(price) || price < 0) {
        errors.push(`${excelRow}-р мөр (“${name}”): Үнэ буруу`);
        continue;
      }
      if (Number.isNaN(stock) || stock < 0 || !Number.isInteger(stock)) {
        errors.push(`${excelRow}-р мөр (“${name}”): Үлдэгдэл буруу (бүхэл тоо)`);
        continue;
      }

      const key = name.toLowerCase();
      if (seenInFile.has(key)) {
        errors.push(
          `Ижил нэр файлд давтагдсан — "${seenInFile.get(key)}" ба "${name}"`,
        );
        continue;
      }
      seenInFile.set(key, name);

      const existing = await findGoodByMerchantAndName(merchantId, name);
      if (existing) {
        errors.push(`Ижил нэртэй бараа аль хэдийн бүртгэгдсэн — "${existing.name}"`);
        continue;
      }

      prepared.push({
        name,
        price,
        stock,
        ware_id: ware.id,
        merchant_id: merchantId,
        in_delivery: 0,
        delivered: 0,
      });
    }

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Импорт амжилтгүй (${errors.length} алдаа)`,
        errors,
      });
    }

    const t = await db.sequelize.transaction();
    try {
      const created = await Good.bulkCreate(prepared, { transaction: t });
      await t.commit();

      const ids = created.map((g) => g.id);
      const data = await Good.findAll({
        where: { id: ids },
        include: [
          { model: User, as: "merchant", attributes: ["id", "username"] },
          { model: Ware, as: "ware", attributes: ["id", "name"] },
        ],
        order: [["name", "ASC"]],
      });

      return res.status(200).json({
        success: true,
        inserted: data.length,
        data,
      });
    } catch (err) {
      await t.rollback();
      throw err;
    }
  } catch (err) {
    console.error("[good.importExcelGoods] error:", err.message);
    return res.status(500).json({
      success: false,
      message: err.message || "Бараа импортлоход алдаа гарлаа",
      errors: [err.message || "Бараа импортлоход алдаа гарлаа"],
    });
  }
};

exports.deleteAll = (req, res) => {
  category.destroy({
    where: {},
    truncate: false
  })
    .then(nums => {
      res.send({ message: `${nums} category were deleted successfully!` });
    })
    .catch(err => {
      res.status(500).send({
        message:
          err.message || "Some error occurred while removing all category."
      });
    });
};

// find all published Categories
exports.findAllPublished = (req, res) => {
  category.findAll({ where: { published: true } })
    .then(data => {
      res.send(data);
    })
    .catch(err => {
      res.status(500).send({
        message:
          err.message || "Some error occurred while retrieving category."
      });
    });
};
