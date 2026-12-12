const db = require("../models");
const Status = db.statuses;
const Op = db.Sequelize.Op;

// Create and Save a new Categories
exports.create = (req, res) => {
  // Validate request
  if (!req.body.status) {
    res.status(400).send({
      message: "Content can not be empty!"
    });
    return;
  }

  // Create a Categories
  const newStat = {
    status: req.body.status,
    color: req.body.color ? String(req.body.color).trim() : "#1890ff",
  };

  // Save Categories in the database
  Status.create(newStat)
  .then(data => {
    res.json({ success: true, data: data });
  })
  .catch(err => {
    res.status(500).json({ success: false, message: err.message || "Some error occurred while creating the Banner." });
  });
};

// Retrieve all Categories from the database.
exports.findAll = async (req, res) => {
  const status = req.query.status;
  var condition = status ? { status: { [Op.like]: `%${status}%` } } : null;

  try {
      console.log("ss");    
    const data = await Status.findAll({ where: condition });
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



exports.findOne = async (req, res) => {
  const id = req.params.id;
  try {
    const data = await Status.findByPk(id);
    if (!data) {
      return res.status(404).json({
        success: false,
        message: `Cannot find status with id=${id}.`,
      });
    }
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error retrieving status with id=" + id,
      error: err.message,
    });
  }
};

exports.update = async (req, res) => {
  const id = req.params.id;

  if (!req.body.status && !req.body.color) {
    return res.status(400).json({
      success: false,
      message: "Request body cannot be empty. status or color is required.",
    });
  }

  const updateData = {};
  if (req.body.status !== undefined) {
    updateData.status = String(req.body.status).trim();
  }
  if (req.body.color !== undefined) {
    updateData.color = String(req.body.color).trim();
  }

  try {
    const [num] = await Status.update(updateData, { where: { id } });
    if (num !== 1) {
      return res.status(404).json({
        success: false,
        message: "Status not found or no changes were made.",
      });
    }
    const updated = await Status.findByPk(id);
    res.json({
      success: true,
      message: "Status was updated successfully.",
      data: updated,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Error updating status with id=" + id,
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


exports.delete = async (req, res) => {
  const id = req.params.id;
  try {
    const num = await Status.destroy({ where: { id } });
    if (num === 1) {
      res.json({ success: true, message: "Status was deleted successfully!" });
    } else {
      res.status(404).json({
        success: false,
        message: `Cannot delete status with id=${id}.`,
      });
    }
  } catch (err) {
    res.status(500).json({
      success: false,
      message: "Could not delete status with id=" + id,
      error: err.message,
    });
  }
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
