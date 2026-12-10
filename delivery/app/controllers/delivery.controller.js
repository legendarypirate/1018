const db = require("../models");
const Delivery = db.deliveries;
const Op = db.Sequelize.Op;
const User = db.users;
const Status = db.statuses;
const Order = db.orders;
const Good = db.goods;
const DeliveryItem = db.delivery_items;
const cloudinary = require('../config/cloudinary');
const { ubDayRange, ubTodayRange, isYmd } = require("../utils/timezone");
const { notifyDriver } = require("../services/fcm.service");

exports.upload = async (req, res) => {
  try {
    const { delivery_id, image } = req.body;
    console.log("Delivery ID:", delivery_id);

    if (!image) {
      return res.status(400).json({ success: false, message: "No base64 image provided" });
    }

    // Decode base64 and write to temp file
    const buffer = Buffer.from(image, 'base64');
    const tempPath = path.join(__dirname, `../../tmp/${Date.now()}.png`);
    fs.writeFileSync(tempPath, buffer);

    const delivery = await Delivery.findByPk(delivery_id);
    if (!delivery) {
      return res.status(404).json({ success: false, message: "Delivery not found" });
    }

    const result = await cloudinary.uploader.upload(tempPath, {
      folder: 'deliveries',
      transformation: [
        { width: 1000, crop: "scale" },
        { quality: "auto" },
        { fetch_format: "auto" },
      ],
    });

    fs.unlinkSync(tempPath); // remove temp file

    delivery.image = result.secure_url;
    await delivery.save();

    res.status(200).json({ success: true, message: "Image uploaded", image: result.secure_url });

  } catch (err) {
    console.error("🔥 Image upload failed!");
    console.error("Message:", err.message);
    console.error("Stack:", err.stack);
    res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
};


const generateDeliveryId = async () => {
  const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let deliveryId;
  let exists = true;

  while (exists) {
    deliveryId = Array.from({ length: 10 }, () => characters[Math.floor(Math.random() * characters.length)]).join('');
    const existing = await Delivery.findOne({ where: { delivery_id: deliveryId } });
    if (!existing) exists = false;
  }

  return deliveryId;
};

exports.status = async (req, res) => {
  const { status_id, delivery_ids } = req.body;

  if (!status_id || !Array.isArray(delivery_ids) || delivery_ids.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Driver ID and a list of delivery IDs are required.",
    });
  }

  try {
    // Bulk update the deliveries
    await Delivery.update(
      {
        status: status_id,
      },
      {
        where: {
          id: delivery_ids,
        },
        fields: ["status"],
      }
    );

    res.json({
      success: true,
      message: "Deliveries allocated and status updated successfully.",
    });
  } catch (error) {
    console.error("Error allocating deliveries:", error);
    res.status(500).json({
      success: false,
      message: "Server error while allocating deliveries.",
    });
  }
};

exports.updateDistrict = async (req, res) => {
  const { dist_id, delivery_ids } = req.body;
  const distId = parseInt(dist_id, 10);

  if (Number.isNaN(distId) || !Array.isArray(delivery_ids) || delivery_ids.length === 0) {
    return res.status(400).json({
      success: false,
      message: "District ID and a list of delivery IDs are required.",
    });
  }

  try {
    await Delivery.update(
      {
        dist_id: distId,
        is_rural: distId === 7,
      },
      {
        where: { id: delivery_ids },
        fields: ["dist_id", "is_rural"],
      }
    );

    res.json({
      success: true,
      message: "Deliveries district updated successfully.",
    });
  } catch (error) {
    console.error("Error updating districts:", error);
    res.status(500).json({
      success: false,
      message: "Server error while updating districts.",
    });
  }
};

// GET /api/delivery/:id/history
exports.getDeliveryHistory = async (req, res) => {
  const deliveryId = req.params.id;

  try {
    const histories = await db.histories.findAll({
      where: { delivery_id: deliveryId },
      include: [
        {
          model: db.users,
          as: 'driver',
          attributes: ['id', 'username', 'phone']
        },
        {
          model: db.statuses,
          as: 'status_name',
          attributes: ['id', 'status', 'color'] // Include color here
        }
      ],
      order: [['createdAt', 'DESC']],
    });

    res.json({
      success: true,
      data: histories,
    });
  } catch (err) {
    console.error("Error fetching history:", err);
    res.status(500).json({
      success: false,
      message: "Server error while fetching history.",
    });
  }
};


exports.getStatusCounts = async (req, res) => {
  try {
    const { merchant_id } = req.query; // <-- Get from frontend

    const where = { is_deleted: false }; // Exclude deleted deliveries
    if (merchant_id) {
      where.merchant_id = merchant_id;
    }

    const counts = await Delivery.findAll({
      attributes: [
        'status',
        [Delivery.sequelize.fn('COUNT', Delivery.sequelize.col('status')), 'count']
      ],
      where,
      group: ['status'],
    });

    const result = {};
    counts.forEach((row) => {
      result[row.status] = parseInt(row.dataValues.count, 10);
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error fetching status counts:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

// Get driver stats by status (each driver's delivery count by status)
exports.driverStatsByStatus = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    // Build date range condition (Asia/Ulaanbaatar)
    const dateCondition = {};
    if (isYmd(startDate) && isYmd(endDate)) {
      const { start, end } = ubDayRange(startDate, endDate);
      dateCondition.createdAt = {
        [Op.between]: [start, end],
      };
    } else {
      const { start, end } = ubTodayRange();
      dateCondition.createdAt = {
        [Op.between]: [start, end],
      };
    }

    // Get all deliveries with driver_id and status
    const deliveries = await Delivery.findAll({
      where: {
        ...dateCondition,
        is_deleted: false,
        driver_id: { [Op.not]: null }, // Only deliveries with assigned drivers
      },
      attributes: ['driver_id', 'status'],
      include: [
        {
          model: User,
          as: 'driver',
          attributes: ['id', 'username'],
        },
      ],
    });

    // Group by driver and status
    const driverStatsMap = {};

    deliveries.forEach((delivery) => {
      const driverId = delivery.driver_id;
      const driverName = delivery.driver?.username || 'Тодорхойгүй';
      const status = delivery.status;

      if (!driverStatsMap[driverId]) {
        driverStatsMap[driverId] = {
          driver_id: driverId,
          driver_name: driverName,
          status_counts: {},
          total_deliveries: 0,
        };
      }

      if (!driverStatsMap[driverId].status_counts[status]) {
        driverStatsMap[driverId].status_counts[status] = 0;
      }

      driverStatsMap[driverId].status_counts[status]++;
      driverStatsMap[driverId].total_deliveries++;
    });

    // Convert to array
    const result = Object.values(driverStatsMap);

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error fetching driver stats by status:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

// Get delivery stats by status (count of each status)
exports.deliveryStatsByStatus = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    // Build date range condition (Asia/Ulaanbaatar)
    const dateCondition = {};
    if (isYmd(startDate) && isYmd(endDate)) {
      const { start, end } = ubDayRange(startDate, endDate);
      dateCondition.createdAt = {
        [Op.between]: [start, end],
      };
    } else {
      const { start, end } = ubTodayRange();
      dateCondition.createdAt = {
        [Op.between]: [start, end],
      };
    }

    const counts = await Delivery.findAll({
      attributes: [
        'status',
        [Delivery.sequelize.fn('COUNT', Delivery.sequelize.col('status')), 'count']
      ],
      where: {
        ...dateCondition,
        is_deleted: false,
      },
      group: ['status'],
    });

    const result = {};
    counts.forEach((row) => {
      result[row.status] = parseInt(row.dataValues.count, 10);
    });

    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error fetching delivery stats by status:', error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
};

exports.statistic = async (req, res) => {
  try {
    const merchantId = req.query.merchant_id;

    const { start, end } = ubTodayRange();

    // Define base where condition (today in Asia/Ulaanbaatar)
    const dateCondition = {
      createdAt: { [Op.between]: [start, end] },
    };

    // Add merchant_id if exists
    const whereDelivery = merchantId ? { merchant_id: merchantId, ...dateCondition } : dateCondition;
    const whereSuccess = merchantId
      ? { merchant_id: merchantId, status: 3, ...dateCondition }
      : { status: 3, ...dateCondition };
    const whereOrder = merchantId ? { merchant_id: merchantId, ...dateCondition } : dateCondition;
    const whereGood = merchantId ? { merchant_id: merchantId, ...dateCondition } : dateCondition;

    const [deliveryCount, successCount, orderCount, goodsCount] = await Promise.all([
      Delivery.count({ where: whereDelivery }),
      Delivery.count({ where: whereSuccess }),
      Order.count({ where: whereOrder }),
      Good.count({ where: whereGood }),
    ]);

    const successRate =
      deliveryCount > 0 ? parseFloat(((successCount / deliveryCount) * 100).toFixed(2)) : 0;

    res.json({
      success: true,
      deliveries_today: deliveryCount,
      successful_deliveries: successCount,
      success_rate_percent: successRate,
      orders_today: orderCount,
      goods_today: goodsCount,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: 'Failed to get statistics',
      error: err.message,
    });
  }
};

// Create and Save a new Categories
exports.create = async (req, res) => {
  if (
    !req.body.merchant_id ||
    !req.body.phone ||
    !req.body.address ||
    !req.body.comment
  ) {
    return res.status(400).send({
      message: "Content can not be empty!",
    });
  }

  const t = await db.sequelize.transaction();

  try {
    const delivery_id = await generateDeliveryId();

    const newDel = {
      delivery_id,
      merchant_id: req.body.merchant_id,
      phone: req.body.phone,
      address: req.body.address,
      dist_id: req.body.dist_id,
      number: req.body.number,       // ✅ New field added
      goods: req.body.goods,       // ✅ New field added

      status: 1,
      is_paid: req.body.is_paid ?? false,
      is_rural: req.body.is_rural ?? false,
      price: req.body.price,
      comment: req.body.comment,
    };

    const delivery = await Delivery.create(newDel, { transaction: t });

 await db.histories.create(
      {
        merchant_id: req.body.merchant_id,
        delivery_id: delivery.id,
        driver_id: null, 
        status: 1, // allowed since allowNull = true

        // allowed since allowNull = true
      },
      { transaction: t }
    );

    if (req.body.items && Array.isArray(req.body.items)) {
      const itemsToInsert = req.body.items.map((item) => ({
        delivery_id: delivery.id,
        good_id: item.good_id,
        quantity: item.quantity || 1,
      }));

      await DeliveryItem.bulkCreate(itemsToInsert, { transaction: t });

      // Reduce stock for each good
      for (const item of req.body.items) {
        const quantity = item.quantity || 1;
        await db.goods.increment(
          { stock: -quantity },
          {
            where: { id: item.good_id },
            transaction: t,
          }
        );
      }
    }

    await t.commit();

    res.json({ success: true, data: delivery });
  } catch (err) {
    await t.rollback();
    console.error(err);
    res.status(500).json({
      success: false,
      message:
        err.message || "Some error occurred while creating the Delivery.",
    });
  }
};


exports.getItemsByDeliveryId = async (req, res) => {
  const deliveryId = req.params.deliveryId;

  if (!deliveryId) {
    return res.status(400).json({ success: false, message: "Delivery ID is required" });
  }

  try {
    const items = await db.delivery_items.findAll({
      where: { delivery_id: deliveryId },
      include: [
        {
          model: db.goods,
          as: 'good',            // matches alias in belongsTo association
          attributes: ['name', ],  // choose fields you want
        }
      ],
    });
    

    res.json({ success: true, data: items });
  } catch (err) {
    console.error(err);
    res.status(500).json({
      success: false,
      message: err.message || "Error fetching delivery items",
    });
  }
};

const DISTRICT_NAME_TO_ID = {
  'баянзүрх': 1,
  'bayanzurkh': 1,
  'хан уул': 2,
  'хан-уул': 2,
  'хануул': 2,
  'khan uul': 2,
  'khan-uul': 2,
  'khanuul': 2,
  'сүхбаатар': 3,
  'sukhbaatar': 3,
  'чингэлтэй': 4,
  'chingeltei': 4,
  'сонгинохайрхан': 5,
  'songinokhairkhan': 5,
  'баянгол': 6,
  'bayangol': 6,
  'орон нутаг': 7,
  'ороннутаг': 7,
  'oron nutag': 7,
  'oronnutag': 7,
  'rural': 7,
};

function resolveImportDistrict(item) {
  const raw = item.district ?? item.dist_id ?? item['Дүүрэг'] ?? '';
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
    .replace(/ё/g, 'е')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const compact = key.replace(/ /g, '');
  const distId =
    DISTRICT_NAME_TO_ID[key] ||
    DISTRICT_NAME_TO_ID[compact] ||
    7;

  return { dist_id: distId, is_rural: distId === 7 };
}

exports.importExcelDeliveries = async (req, res) => {
  const { deliveries } = req.body;

  try {
    const results = [];

    for (const item of deliveries) {
      // Convert merchantName to string to prevent SQL injection issues
      const merchantName = String(item.merchantName || '').trim();
      if (!merchantName) continue;

      const merchant = await User.findOne({ 
        where: { username: merchantName } 
      });
      
      if (!merchant) {
        console.log(`Merchant not found: ${merchantName}`);
        continue;
      }

      const delivery_id = await generateDeliveryId();
      const district = resolveImportDistrict(item);

      const newDelivery = await Delivery.create({
        delivery_id,
        merchant_id: merchant.id,
        phone: String(item.phone || ''),       // Ensure phone is string
        address: String(item.address || ''),   // Address is separate from district
        dist_id: district.dist_id,
        is_rural: district.is_rural,
        price: parseFloat(item.price) || 0,    // Parse price safely
        comment: String(item.comment || ''),   // Ensure comment is string
        goods: String(item.goods || ''),       // ✅ New field added
        number: String(item.number || ''),       // ✅ New field added
        status: 1,
        driver_id: null,
      });

      results.push(newDelivery);
    }

    res.status(200).json({ success: true, inserted: results.length });
  } catch (err) {
    console.error('Import error:', err);
    res.status(500).json({ success: false, message: 'Failed to import deliveries.' });
  }
};


  //80989497

 exports.allocateDeliveries = async (req, res) => {
  const { driver_id, delivery_ids } = req.body;

  if (!driver_id || !Array.isArray(delivery_ids) || delivery_ids.length === 0) {
    return res.status(400).json({
      success: false,
      message: "Driver ID and a list of delivery IDs are required.",
    });
  }

  const t = await db.sequelize.transaction();

  try {
    // 🔹 Bulk update deliveries: assign driver and update status
    await Delivery.update(
      {
        driver_id,
        status: 2, // allocated
      },
      {
        where: { id: delivery_ids },
        transaction: t,
        fields: ["driver_id", "status"],
      }
    );

    // 🔹 Fetch deliveries to get merchant_id for each (for history)
    const deliveries = await Delivery.findAll({
      where: { id: delivery_ids },
      attributes: ["id", "merchant_id"],
      transaction: t,
    });

    // 🔹 Create a history record for each delivery with status = 2
    const historyRecords = deliveries.map((d) => ({
      merchant_id: d.merchant_id,
      delivery_id: d.id,
      driver_id,
      status: 2, // allocated
    }));

    await db.histories.bulkCreate(historyRecords, { transaction: t });

    await t.commit();

    const count = delivery_ids.length;
    notifyDriver(db, driver_id, {
      title: "Шинэ хүргэлт",
      body: count === 1
        ? "Танд 1 хүргэлт хуваарилагдлаа"
        : `Танд ${count} хүргэлт хуваарилагдлаа`,
      data: {
        type: "delivery_assigned",
        count,
        driver_id,
      },
    }).catch((err) => console.error("FCM allocate:", err));

    res.json({
      success: true,
      message: "Deliveries allocated, status updated, and history recorded successfully.",
    });
  } catch (error) {
    await t.rollback();
    console.error("Error allocating deliveries:", error);
    res.status(500).json({
      success: false,
      message: "Server error while allocating deliveries.",
    });
  }
};

  
// Retrieve all Categories from the database.
exports.findAll = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const merchantId = req.query.merchant_id;
    const statusIds = req.query.status_ids
      ? req.query.status_ids.split(',').map(Number)
      : [];
    const startDate = req.query.start_date;
    const endDate = req.query.end_date;
    const phone = req.query.phone;
    const driverId = req.query.driver_id;
    const distId = req.query.dist_id; // Add district ID filter

    // Build WHERE clause
    const where = {
      is_deleted: { [Op.not]: true },
    };

    if (merchantId) {
      where.merchant_id = merchantId;
    }

    if (statusIds.length > 0) {
      where.status = { [Op.in]: statusIds };
    }

    if (phone) {
      where.phone = { [Op.like]: `%${phone}%` }; // partial match
    }

    if (driverId) {
      where.driver_id = driverId;
    }

    if (distId) {
      const parsedDistId = parseInt(distId, 10);
      // 7 = Орон нутаг: include explicit rural rows and older imports with no district
      if (parsedDistId === 7) {
        where[Op.or] = [
          { dist_id: 7 },
          { dist_id: null },
          { is_rural: true },
        ];
      } else {
        where.dist_id = parsedDistId;
      }
    }

    // Date range (inclusive, Ulaanbaatar time)
    if (startDate && endDate) {
      const start = new Date(`${startDate}T00:00:00+08:00`);
      const end = new Date(`${endDate}T23:59:59+08:00`);
      where.delivered_at = { [Op.between]: [start, end] };
    }

    const { count, rows } = await Delivery.findAndCountAll({
      where,
      limit,
      offset,
      include: [
        {
          model: User,
          as: 'merchant',
          attributes: ['username'],
        },
        {
          model: Status,
          as: 'status_name',
          attributes: ['status', 'color'],
        },
        {
          model: User,
          as: 'driver',
          attributes: ['username'],
        },
      ],
      order: [['id', 'DESC']],
    });

    const formattedDeliveries = rows.map(delivery => delivery.toJSON());

    res.status(200).json({
      success: true,
      data: formattedDeliveries,
      pagination: {
        total: count,
        page,
        limit,
      },
    });
  } catch (error) {
    console.error("findAll error:", error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

exports.findAllWithDate = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const offset = (page - 1) * limit;

    const { startDate, endDate, driverId, merchantId, statusIds } = req.query;

    const where = {};

    const parsedStatusIds = statusIds
      ? statusIds.split(',').map((id) => parseInt(id, 10)).filter((id) => !Number.isNaN(id))
      : [3, 7];

    const deliveredStatuses = [3, 7];

    // Date range (inclusive, Ulaanbaatar time)
    if (startDate && endDate) {
      const start = new Date(`${startDate}T00:00:00+08:00`);
      const end = new Date(`${endDate}T23:59:59+08:00`);

      const deliveredIds = parsedStatusIds.filter((id) => deliveredStatuses.includes(id));
      const updatedIds = parsedStatusIds.filter((id) => !deliveredStatuses.includes(id));

      if (deliveredIds.length > 0 && updatedIds.length > 0) {
        where[Op.or] = [
          {
            status: { [Op.in]: deliveredIds },
            delivered_at: { [Op.gte]: start, [Op.lte]: end },
          },
          {
            status: { [Op.in]: updatedIds },
            updatedAt: { [Op.gte]: start, [Op.lte]: end },
          },
        ];
      } else if (deliveredIds.length > 0) {
        where.status = { [Op.in]: deliveredIds };
        where.delivered_at = { [Op.gte]: start, [Op.lte]: end };
      } else {
        where.status = { [Op.in]: updatedIds };
        where.updatedAt = { [Op.gte]: start, [Op.lte]: end };
      }
    } else {
      where.status = { [Op.in]: parsedStatusIds };
    }

    if (driverId) {
      where.driver_id = driverId;
    }

    if (merchantId) {
      where.merchant_id = merchantId;
    }

    const { count, rows } = await Delivery.findAndCountAll({
      where,
      limit,
      offset,
      include: [
        {
          model: User,
          as: 'merchant',
          attributes: ['username'],
        },
        {
          model: Status,
          as: 'status_name',
          attributes: ['status', 'color'],
        },
        {
          model: User,
          as: 'driver',
          attributes: ['username'],
        },
      ],
      order: [['id', 'DESC']],
    });

    const formattedDeliveries = rows.map((delivery) => delivery.toJSON());

    res.status(200).json({
      success: true,
      data: formattedDeliveries,
      pagination: {
        total: count,
        page,
        limit,
      },
    });
  } catch (error) {
    console.error("findAllWithDate error:", error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};


// Find a single Categories with an id
exports.findOne = async (req, res) => {
  const id = req.params.id;
  
  try {
    const delivery = await Delivery.findOne({
      where: { id },
      include: [
        {
          model: User,
          as: 'merchant',     // alias in model associations
          attributes: ['id', 'username','phone'] // select only what you need
        },
        {
          model: Status,
          as: 'status_name',   // alias for status table
          attributes: ['id', 'status']
        }
      ]
    });

    if (delivery) {
      res.json({
        success: true,
        data: delivery
      });
    } else {
      res.status(404).json({ success: false, message: 'Delivery not found' });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};


// Update a Categories by the id in the request
exports.update = (req, res) => {
  const id = req.params.id;

  // Validate request (ensure at least one field is provided)
  if (!req.body.phone && !req.body.address && !req.body.price && !req.body.goods && !req.body.number && !req.body.comment && req.body.dist_id == null) {
    return res.status(400).json({
      success: false,
      message: "Request body cannot be empty. At least one field is required.",
    });
  }

  // Prepare the data for updating
  const updateData = {
    phone: req.body.phone || null,
    address: req.body.address || null,
    price: req.body.price || null,
    goods: req.body.goods || null,
    number: req.body.number || null,
    comment: req.body.comment || null,
  };

  if (req.body.dist_id !== undefined && req.body.dist_id !== null && req.body.dist_id !== '') {
    const distId = parseInt(req.body.dist_id, 10);
    if (!Number.isNaN(distId)) {
      updateData.dist_id = distId;
      updateData.is_rural = distId === 7 || req.body.is_rural === true;
    }
  }

  // Remove null or undefined values from updateData
  Object.keys(updateData).forEach(key => {
    if (updateData[key] === null || updateData[key] === undefined) {
      delete updateData[key];
    }
  });

  // Update the delivery entry in the database
  Delivery.update(updateData, { where: { id: id } })
    .then((num) => {
      if (num[0] === 1) {
        return Delivery.findByPk(id); // Fetch the updated delivery
      } else {
        throw new Error("Delivery not found or no changes were made.");
      }
    })
    .then((updatedDelivery) => {
      res.json({
        success: true,
        message: "Delivery was updated successfully.",
        data: updatedDelivery,
      });
    })
    .catch((err) => {
      res.status(500).json({
        success: false,
        message: "Error updating delivery with id=" + id,
        error: err.message,
      });
    });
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
// Delete a category with the specified id in the request
exports.delete = (req, res) => {
  const id = req.params.id;

  Delivery.destroy({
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

exports.deleteMultiple = async (req, res) => {
  const { ids } = req.body;
  try {
    await Delivery.update(
      { is_deleted: true },
      { where: { id: ids } }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};


// Delete all Tutorials from the database.
exports.deleteAll = (req, res) => {
  Delivery.destroy({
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
