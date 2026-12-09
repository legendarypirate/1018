module.exports = app => {
    const auth = require("../controllers/auth.controller");
  
    var router = require("express").Router();
  
    // Login route
    router.post("/login", auth.login);

    router.post("/mobile_login", auth.mobile_login);

    // Register route
    router.post("/register", auth.register);
    router.post("/mobile_register", auth.mobile_register);

    // Verify token route (to protect routes that need authentication)
    router.get("/verify", auth.verifyToken, (req, res) => {
      res.status(200).send("Token is valid!");
    });

    router.post("/verifyOtp", auth.verifyOtp);
    router.post("/updateInfo", auth.updateInfo);
    router.post("/fcm-token", auth.saveFcmToken);
    router.post("/fcm-token/clear", auth.clearFcmToken);

  
    app.use("/api/auth", router);
  };
  