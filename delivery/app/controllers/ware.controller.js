const db = require("../models");
const Ware = db.wares;
const Good = db.goods;
const Request = db.requests;
const Op = db.Sequelize.Op;

function serializeWare(ware) {
  const json = ware.toJSON ? ware.toJSON() : ware;
  const goodsCount = Array.isArray(json.goods) ? json.goods.length : Number(json.goodsCount || 0);
  const requestCount = Array.isArray(json.requests) ? json.requests.length : Number(json.requestCount || 0);
  return {
    ...json,
    goodsCount,
    requestCount,
    unused: goodsCount === 0 && requestCount === 0,
    goods: undefined,
    requests: undefined,
  };
}

async function usageCounts(id) {
  const [goodsCount, requestCount] = await Promise.all([
    Good.count({ where: { ware_id: id } }),
    Request.count({ where: { ware_id: id } }),
  ]);
  return { goodsCount, requestCount };
}

exports.create = (req, res) => {
  if (!req.body.name || !String(req.body.name).trim()) {
    return res.status(400).send({
      success: false,
      message: "Агуулахын нэр оруулна уу",
    });
  }

  Ware.create({ name: String(req.body.name).trim() })
    .then((data) => {
      res.send({
        success: true,
        data,
      });
    })
    .catch((err) => {
      res.status(500).send({
        success: false,
        message: err.message || "Агуулах үүсгэхэд алдаа гарлаа",
      });
    });
};

exports.findAll = async (req, res) => {
  const name = req.query.name;
  const condition = name ? { name: { [Op.like]: `%${name}%` } } : null;

  try {
    const data = await Ware.findAll({
      where: condition,
      include: [
        { model: Good, as: "goods", attributes: ["id"] },
        { model: Request, as: "requests", attributes: ["id"] },
      ],
      order: [["id", "DESC"]],
    });

    res.send({
      success: true,
      data: data.map(serializeWare),
    });
  } catch (err) {
    res.status(500).send({
      success: false,
      message: err.message || "Агуулах жагсаалт татахад алдаа гарлаа",
    });
  }
};

exports.findOne = async (req, res) => {
  const id = req.params.id;
  try {
    const data = await Ware.findByPk(id, {
      include: [
        { model: Good, as: "goods", attributes: ["id"] },
        { model: Request, as: "requests", attributes: ["id"] },
      ],
    });
    if (!data) {
      return res.status(404).send({
        success: false,
        message: `Агуулах олдсонгүй (id=${id})`,
      });
    }
    res.send({ success: true, data: serializeWare(data) });
  } catch (err) {
    res.status(500).send({
      success: false,
      message: "Агуулах уншихад алдаа гарлаа",
    });
  }
};

exports.update = async (req, res) => {
  const id = req.params.id;
  if (!req.body.name || !String(req.body.name).trim()) {
    return res.status(400).send({
      success: false,
      message: "Агуулахын нэр оруулна уу",
    });
  }

  try {
    const [num] = await Ware.update(
      { name: String(req.body.name).trim() },
      { where: { id } }
    );
    if (num === 1) {
      return res.send({
        success: true,
        message: "Агуулах шинэчлэгдлээ",
      });
    }
    res.status(404).send({
      success: false,
      message: `Агуулах олдсонгүй (id=${id})`,
    });
  } catch (err) {
    res.status(500).send({
      success: false,
      message: "Агуулах шинэчлэхэд алдаа гарлаа",
    });
  }
};

exports.delete = async (req, res) => {
  const id = req.params.id;
  try {
    const ware = await Ware.findByPk(id);
    if (!ware) {
      return res.status(404).send({
        success: false,
        message: `Агуулах олдсонгүй (id=${id})`,
      });
    }

    const { goodsCount, requestCount } = await usageCounts(id);
    if (goodsCount > 0 || requestCount > 0) {
      return res.status(400).send({
        success: false,
        message:
          "Энэ агуулах ашиглагдаж байна. Бараа эсвэл хүсэлттэй агуулахаа устгах боломжгүй.",
      });
    }

    await Ware.destroy({ where: { id } });
    res.send({
      success: true,
      message: "Агуулах устгагдлаа",
    });
  } catch (err) {
    res.status(500).send({
      success: false,
      message: "Агуулах устгахад алдаа гарлаа",
    });
  }
};

exports.deleteAll = (req, res) => {
  res.status(405).send({
    success: false,
    message: "Бүх агуулахыг нэг дор устгах боломжгүй",
  });
};

exports.findAllPublished = (req, res) => {
  Ware.findAll()
    .then((data) => {
      res.send({ success: true, data });
    })
    .catch((err) => {
      res.status(500).send({
        success: false,
        message: err.message || "Агуулах жагсаалт татахад алдаа гарлаа",
      });
    });
};
