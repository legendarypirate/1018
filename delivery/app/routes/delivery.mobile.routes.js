const multer = require('multer');

// Configure multer for memory storage
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  }
});

module.exports = app => {
    const delivery = require("../controllers/delivery.mobile.controller.js");
    var router = require("express").Router();

    // TODO: re-enable after driver app 1.0.34+ is widely installed (sends Bearer token)
    // const { authenticate } = require("../middleware/auth.middleware");
    // router.use(authenticate);

    router.get("/reportcustomer", delivery.getCounts);

    router.get("/reportdata", delivery.getDeliveryStatusSummary);

    router.get("/report", delivery.report);
    router.get("/merchant", delivery.findMerchantDelivery);
    router.get("/driver/:id/status-3", delivery.findDeliveryDone);

    router.get('/:driver_id/status-counts', delivery.getStatusCountsByDriver);

    // Get deliveries for a driver (mobile)
    router.get("/my", delivery.findUserDeliveries);

    router.get("/eachstatus/:id/:status", delivery.findWithStatus);


    // Mark delivery as complete
    router.post("/complete/:id", delivery.completeDelivery);
    router.put("/:id/status", delivery.updateStatus);
    router.get("/driver/:id/status-2", delivery.findDriverDeliveriesWithStatus);
    router.get("/:deliveryId", delivery.findByDeliverId);

    router.get("/eachstatuscustomer/:id/:status", delivery.findWithStatusCustomer);

    app.use('/api/mobile/delivery', router);
};
