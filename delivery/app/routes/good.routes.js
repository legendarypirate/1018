module.exports = app => {
    const good = require("../controllers/good.controller.js");
    const { authenticate } = require("../middleware/auth.middleware");
  
    var router = require("express").Router();

    router.get("/", good.findAll);

    router.use(authenticate);

    router.get("/sales-report", good.getSalesReport);

    router.post("/import", good.importExcelGoods);

    router.post("/:id/image", good.uploadImage);
    router.patch("/:id/stock", good.updateStock);
    router.get("/:id/history", good.getHistory);
    router.get("/:id/deliveries", good.getDeliveriesByStockType);
    // Create a new Tutorial
    router.post("/", good.create);
  
    // Retrieve all published Tutorials
    router.get("/published", good.findAllPublished);
  
    // Retrieve a single Tutorial with id
    router.get("/:id", good.findOne);
  
    // Update a Tutorial with id
    router.patch("/:id", good.update);
  
    // Delete a Tutorial with id
    router.delete("/:id", good.delete);
  
    // Delete all Tutorials
    router.delete("/", good.deleteAll);
  

    app.use('/api/good', router);
  };
  