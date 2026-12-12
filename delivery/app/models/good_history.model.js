module.exports = (sequelize, Sequelize) => {
  const GoodHistory = sequelize.define("good_history", {
    good_id: {
      type: Sequelize.INTEGER,
      allowNull: false,
    },
    type: {
      type: Sequelize.INTEGER,
      allowNull: false,
      // 1: Admin income, 2: Admin expense,
      // 3: Delivery created (stock → in_delivery),
      // 4: Returned to warehouse (cancel / delete / status 5),
      // 5: Delivery completed (in_delivery → delivered)
      validate: {
        isIn: [[1, 2, 3, 4, 5]],
      },
    },
    amount: {
      type: Sequelize.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },
    /** Warehouse stock after this movement */
    stock_after: {
      type: Sequelize.INTEGER,
      allowNull: true,
    },
    /** In-delivery counter after this movement */
    in_delivery_after: {
      type: Sequelize.INTEGER,
      allowNull: true,
    },
    /** Delivered lifetime counter after this movement */
    delivered_after: {
      type: Sequelize.INTEGER,
      allowNull: true,
    },
    /** Delivery status at the time of this event (1..6) */
    delivery_status: {
      type: Sequelize.INTEGER,
      allowNull: true,
    },
    delivery_id: {
      type: Sequelize.INTEGER,
      allowNull: true,
    },
    user_id: {
      type: Sequelize.INTEGER,
      allowNull: true,
      comment: "Admin user who made income/expense transaction",
    },
    comment: {
      type: Sequelize.STRING,
      allowNull: true,
    },
  });

  return GoodHistory;
};
