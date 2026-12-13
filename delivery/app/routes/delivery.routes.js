module.exports = app => {
    const delivery = require("../controllers/delivery.controller.js");
  
    var router = require("express").Router();
    router.get("/statistic", delivery.statistic);
  router.post("/status", delivery.status);
    router.post("/district", delivery.updateDistrict);

    router.post("/allocate", delivery.allocateDeliveries);
    router.post("/toggle-good-back", delivery.toggleGoodBack);
    router.get("/findAllWithDate", delivery.findAllWithDate);
  router.post("/mark-paid", delivery.markDeliveriesPaid);

    // Create a new Tutorial
    router.post("/", delivery.create);
  
    // Retrieve all Tutorials
    router.get("/", delivery.findAll);
    router.get('/delivery-status-counts', delivery.getStatusCounts);
    router.get('/driver-stats-by-status', delivery.driverStatsByStatus);
    router.get('/delivery-stats-by-status', delivery.deliveryStatsByStatus);

  router.get("/:deliveryId/items", delivery.getItemsByDeliveryId);
  router.get("/:id/history", delivery.getDeliveryHistory);

    router.post("/upload", delivery.upload);

  router.post("/delete-multiple", delivery.deleteMultiple);

    // Retrieve all published Tutorials
    router.get("/published", delivery.findAllPublished);
  
    // Retrieve a single Tutorial with id
    router.get("/:id", delivery.findOne);
  
    // Update a Tutorial with id
    router.put("/:id", delivery.update);

    router.post('/import', delivery.importExcelDeliveries);

    // Delete a Tutorial with id
    router.delete("/:id", delivery.delete);
  
    // Delete all Tutorials
    router.delete("/", delivery.deleteAll);
  
    app.use('/api/delivery', router);
  };
  