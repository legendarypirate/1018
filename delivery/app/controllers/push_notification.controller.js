const db = require("../models");
const PushNotification = db.push_notifications;
const { Op } = db.Sequelize;

exports.inbox = async (req, res) => {
  const userId = parseInt(req.query.user_id, 10);
  const limit = Math.min(parseInt(req.query.limit, 10) || 10, 50);
  const offset = parseInt(req.query.offset, 10) || 0;

  if (!userId) {
    return res.status(400).json({ success: false, message: "user_id is required" });
  }

  try {
    const where = { user_id: userId };
    const { rows, count } = await PushNotification.findAndCountAll({
      where,
      order: [["createdAt", "DESC"]],
      limit,
      offset,
    });
    const unread = await PushNotification.count({
      where: { user_id: userId, is_read: { [Op.ne]: true } },
    });
    res.json({
      success: true,
      data: rows,
      total: count,
      unread,
      limit,
      offset,
    });
  } catch (err) {
    console.error("inbox:", err);
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.unread = async (req, res) => {
  const userId = parseInt(req.query.user_id, 10);
  if (!userId) {
    return res.status(400).json({ success: false, message: "user_id is required" });
  }
  try {
    const unread = await PushNotification.count({
      where: { user_id: userId, is_read: { [Op.ne]: true } },
    });
    res.json({ success: true, unread });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.markRead = async (req, res) => {
  const userId = parseInt(req.body.user_id, 10);
  const ids = Array.isArray(req.body.ids) ? req.body.ids : null;
  if (!userId) {
    return res.status(400).json({ success: false, message: "user_id is required" });
  }
  try {
    const where = { user_id: userId };
    if (ids && ids.length) where.id = ids;
    await PushNotification.update({ is_read: true }, { where });
    const unread = await PushNotification.count({
      where: { user_id: userId, is_read: { [Op.ne]: true } },
    });
    res.json({ success: true, unread });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
