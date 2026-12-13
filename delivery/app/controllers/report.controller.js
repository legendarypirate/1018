const db = require("../models");
const Delivery = db.deliveries;
const Op = db.Sequelize.Op;
const Summary = db.summaries; // Add this
const Status = db.statuses; // Add this
const User = db.users; // Add this
const DriverReportCash = db.driver_report_cashes;
const emailService = require("../services/email.service");

const dayjs = require("dayjs");
const utc = require("dayjs/plugin/utc");
const timezone = require("dayjs/plugin/timezone");
const { DRIVER_FEE_PER_DELIVERY } = require("../constants/delivery");

dayjs.extend(utc);
dayjs.extend(timezone);
const { sequelize } = require('../models'); // adjust path if needed

exports.sendMerchantReportEmails = async (req, res) => {
  const { reports } = req.body;

  if (!Array.isArray(reports) || reports.length === 0) {
    return res.status(400).json({
      success: false,
      message: "A non-empty reports array is required.",
    });
  }

  const results = [];

  for (const report of reports) {
    const merchantId = Number(report.merchantId);
    try {
      if (!merchantId) {
        throw new Error("Missing merchantId");
      }

      const merchant = await User.findOne({
        where: { id: merchantId, role_id: 2 },
      });
      if (!merchant) {
        throw new Error("Merchant not found");
      }
      if (!merchant.email || !String(merchant.email).trim()) {
        throw new Error("Merchant has no email address");
      }

      await emailService.sendMerchantReportEmail(
        String(merchant.email).trim(),
        merchant.username,
        report
      );
      results.push({
        merchantId,
        name: merchant.username,
        email: merchant.email,
        success: true,
      });
    } catch (error) {
      console.error(`Report email failed for merchant ${merchantId}:`, error);
      results.push({
        merchantId: merchantId || null,
        name: report.name,
        success: false,
        message: error.message || "Failed to send email",
      });
    }
  }

  const sent = results.filter((result) => result.success).length;
  const failed = results.length - sent;

  return res.status(failed === results.length ? 500 : 200).json({
    success: failed === 0,
    message:
      failed === 0
        ? `${sent} имэйл амжилттай илгээгдлээ.`
        : `${sent} имэйл илгээгдэж, ${failed} амжилтгүй боллоо.`,
    results,
  });
};

exports.getTotalPriceByDriverAndDate = async (req, res) => {
  const { delivery_ids } = req.body;

  if (!Array.isArray(delivery_ids) || delivery_ids.length === 0) {
    return res.status(400).json({
      success: false,
      message: "A list of delivery IDs is required.",
    });
  }

  const t = await sequelize.transaction(); // Start transaction

  try {
    // 1. Fetch deliveries
    const deliveries = await Delivery.findAll({
      where: {
        id: {
          [Op.in]: delivery_ids
        }
      },
      transaction: t,
    });

    if (deliveries.length !== delivery_ids.length) {
      throw new Error("Some delivery records were not found.");
    }

    // 2. Calculate values
    const totalPrice = deliveries.reduce((sum, d) => sum + parseFloat(d.price), 0);
    const deliveryCount = deliveries.length;
    const driverFee = DRIVER_FEE_PER_DELIVERY * deliveryCount;
    const accountAmount = totalPrice - driverFee;
    const driverId = deliveries[0].driver_id;

    // 3. Insert into Summary table and get the summary ID
    const summary = await Summary.create({
      driver_id: driverId,
      total: totalPrice,
      driver: driverFee,
      number_delivery: deliveryCount,
      account: accountAmount,
    }, { transaction: t });

    // 4. Update deliveries: is_reported = true and report_id = summary.id
    await Delivery.update(
      {
        is_reported: true,
        report_id: summary.id
      },
      {
        where: {
          id: delivery_ids,
        },
        transaction: t,
      }
    );

    await t.commit(); // ✅ Commit if all successful

    res.json({
      success: true,
      message: "Deliveries reported and summary created successfully.",
      data: {
        total: totalPrice,
        driver: driverFee,
        account: accountAmount,
        driver_id: driverId,
        summary_id: summary.id
      }
    });

  } catch (error) {
    await t.rollback(); // ❌ Rollback on any error
    console.error("Error in transaction:", error);
    res.status(500).json({
      success: false,
      message: "Transaction failed. Rolled back.",
      error: error.message,
    });
  }
};


exports.getTotalPriceByMerchantAndDate = async (req, res) => {
  const { delivery_ids } = req.body;

  if (!Array.isArray(delivery_ids) || delivery_ids.length === 0) {
    return res.status(400).json({
      success: false,
      message: "A list of delivery IDs is required.",
    });
  }

  const t = await sequelize.transaction(); // Start transaction

  try {
    // 1. Fetch deliveries
    const deliveries = await Delivery.findAll({
      where: {
        id: {
          [Op.in]: delivery_ids
        }
      },
      transaction: t,
    });

    if (deliveries.length !== delivery_ids.length) {
      throw new Error("Some delivery records were not found.");
    }

    // 2. Calculate values
    const totalPrice = deliveries.reduce((sum, d) => sum + parseFloat(d.price), 0);
    const deliveryCount = deliveries.length;
    const driverFee = DRIVER_FEE_PER_DELIVERY * deliveryCount;
    const accountAmount = totalPrice - driverFee;
    const merchantId = deliveries[0].merchant_id;

    // 3. Insert into Summary table and get the summary ID
    const summary = await Summary.create({
      merchant_id: merchantId,
      total: totalPrice,
      driver: driverFee,
      number_delivery: deliveryCount,
      account: accountAmount,
    }, { transaction: t });

    // 4. Update deliveries: is_reported = true and report_id = summary.id
    await Delivery.update(
      {
        is_reported: true,
        report_id: summary.id
      },
      {
        where: {
          id: delivery_ids,
        },
        transaction: t,
      }
    );

    await t.commit(); // ✅ Commit if all successful

    res.json({
      success: true,
      message: "Deliveries reported and summary created successfully.",
      data: {
        total: totalPrice,
        driver: driverFee,
        account: accountAmount,
        merchant_id: merchantId,
        summary_id: summary.id
      }
    });

  } catch (error) {
    await t.rollback(); // ❌ Rollback on any error
    console.error("Error in transaction:", error);
    res.status(500).json({
      success: false,
      message: "Transaction failed. Rolled back.",
      error: error.message,
    });
  }
};

// Retrieve all Categories from the database.
exports.findAll = async (req, res) => {
  const name = req.query.name;
  var condition = name ? { name: { [Op.like]: `%${name}%` } } : null;

  try {
      console.log("ss");    
    const data = await category.findAll({ where: condition });
    console.log(data);

    res.send({
      success: true,
      data: data
    });
  } catch (err) {
    res.status(500).send({
      success: false,
      message: err.message || "Some error occurred while retrieving Categories."
    });
  }
};

exports.findDeliveriesByReportId = async (req, res) => {
  const { id } = req.params;

  try {
    const deliveries = await Delivery.findAll({
      where: { report_id: id },
      include: [
        {
          model: User,
          as: 'merchant',
          attributes: ['username'],
        },
        {
          model: Status,
          as: 'status_name',
          attributes: ['status', 'color'], // make sure status has these fields
        }
      ],
      attributes: ['id', 'merchant_id', 'phone', 'address', 'driver_id', 'price', 'status', 'createdAt'],
    });

    res.json({
      success: true,
      data: deliveries,
    });
  } catch (error) {
    console.error('Error fetching deliveries by report ID:', error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch deliveries for the given report ID.",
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

// Update a Categories by the id in the request
exports.update = (req, res) => {
  const id = req.params.id;

  // Validate request (ensure at least one field is provided)
  if (!req.body.brand && !req.body.nature) {
    return res.status(400).json({
      success: false,
      message: "Request body cannot be empty. At least brand or nature is required.",
    });
  }

  // Prepare the data for updating
  const updateData = {
    brand: req.body.brand || null,
    nature: req.body.nature || null,
  };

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

  category.destroy({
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

// Get driver goods report by status
exports.getDriverGoodsReport = async (req, res) => {
  try {
    const { driver_id, start_date, end_date } = req.query;

    if (!driver_id) {
      return res.status(400).json({
        success: false,
        message: "driver_id is required",
      });
    }

    if (!start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: "start_date and end_date are required",
      });
    }

    // Build date range for createdAt (not delivered_at)
    const startDateTime = new Date(`${start_date}T00:00:00+08:00`);
    const endDateTime = new Date(`${end_date}T23:59:59+08:00`);

    // Fetch all deliveries for the driver within the date range
    const deliveries = await Delivery.findAll({
      where: {
        driver_id: parseInt(driver_id),
        createdAt: {
          [Op.between]: [startDateTime, endDateTime],
        },
        is_deleted: false,
      },
      include: [
        {
          model: User,
          as: 'driver',
          attributes: ['id', 'username'],
        },
      ],
      attributes: ['id', 'goods', 'number', 'status', 'createdAt'],
    });

    // Get all statuses to ensure we have columns for all
    const allStatuses = await Status.findAll({
      attributes: ['id', 'status', 'color'],
      order: [['id', 'ASC']],
    });

    // Create a map to store goods data
    // Key: normalized goods name (lowercase), Value: goods data with status counts
    const goodsMap = new Map();

    deliveries.forEach((delivery) => {
      const rawGoodsName = delivery.goods || 'Бараа нэргүй';
      const goodsName = rawGoodsName.trim();
      const normalizedKey = goodsName.toLowerCase();
      const number = parseFloat(delivery.number || '0') || 0;
      const status = delivery.status;

      if (!goodsMap.has(normalizedKey)) {
        // Initialize with all statuses set to 0
        const statusCounts = {};
        allStatuses.forEach((s) => {
          statusCounts[s.id] = 0;
        });

        goodsMap.set(normalizedKey, {
          goodsName: goodsName, // Store original name for display
          totalNumber: 0,
          statusCounts: statusCounts,
          totalDeliveries: 0,
        });
      }

      const goodsData = goodsMap.get(normalizedKey);
      goodsData.totalNumber += number;
      goodsData.totalDeliveries += 1;

      // Add to the specific status count
      if (goodsData.statusCounts.hasOwnProperty(status)) {
        goodsData.statusCounts[status] += number;
      }
    });

    // Convert to array format
    const goodsReport = Array.from(goodsMap.values()).map((data) => ({
      goodsName: data.goodsName,
      totalNumber: data.totalNumber,
      statusCounts: data.statusCounts,
      totalDeliveries: data.totalDeliveries,
    }));

    // Get driver name
    const driverName = deliveries.length > 0 
      ? deliveries[0].driver?.username || 'Тодорхойгүй'
      : 'Тодорхойгүй';

    res.json({
      success: true,
      data: {
        driverId: parseInt(driver_id),
        driverName,
        goods: goodsReport,
        statuses: allStatuses.map(s => ({
          id: s.id,
          status: s.status,
          color: s.color,
        })),
      },
    });
  } catch (error) {
    console.error('Error in getDriverGoodsReport:', error);
    res.status(500).json({
      success: false,
      message: "Failed to generate driver goods report.",
      error: error.message,
    });
  }
};

/** Driver report: cash (бэлэн) amounts for a date range */
exports.getDriverReportCash = async (req, res) => {
  const { start_date, end_date } = req.query;

  if (!start_date || !end_date) {
    return res.status(400).json({
      success: false,
      message: "start_date and end_date are required.",
    });
  }

  try {
    const rows = await DriverReportCash.findAll({
      where: { start_date, end_date },
      include: [
        {
          model: User,
          as: "driver",
          attributes: ["id", "username"],
        },
      ],
    });

    res.json({
      success: true,
      data: rows.map((row) => ({
        driverId: row.driver_id,
        driverName: row.driver?.username || null,
        cash: parseFloat(row.cash) || 0,
      })),
    });
  } catch (error) {
    console.error("Error fetching driver report cash:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch driver report cash.",
      error: error.message,
    });
  }
};

exports.upsertDriverReportCash = async (req, res) => {
  const { driver_id, start_date, end_date, cash } = req.body;

  if (!driver_id || !start_date || !end_date) {
    return res.status(400).json({
      success: false,
      message: "driver_id, start_date, and end_date are required.",
    });
  }

  const parsedCash = parseFloat(cash);
  const safeCash = Number.isFinite(parsedCash) ? Math.max(0, parsedCash) : 0;

  try {
    const driver = await User.findByPk(driver_id);
    if (!driver) {
      return res.status(404).json({
        success: false,
        message: "Driver not found.",
      });
    }

    const [record, created] = await DriverReportCash.findOrCreate({
      where: { driver_id, start_date, end_date },
      defaults: { cash: safeCash },
    });

    if (!created) {
      await record.update({ cash: safeCash });
    }

    res.json({
      success: true,
      message: "Driver report cash saved.",
      data: {
        driverId: record.driver_id,
        cash: parseFloat(record.cash) || 0,
      },
    });
  } catch (error) {
    console.error("Error saving driver report cash:", error);
    res.status(500).json({
      success: false,
      message: "Failed to save driver report cash.",
      error: error.message,
    });
  }
};
