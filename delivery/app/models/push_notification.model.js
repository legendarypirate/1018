module.exports = (sequelize, Sequelize) => {
  const PushNotification = sequelize.define("push_notification", {
    user_id: {
      type: Sequelize.INTEGER,
    },
    title: {
      type: Sequelize.TEXT,
    },
    body: {
      type: Sequelize.TEXT,
    },
    type: {
      type: Sequelize.STRING,
    },
    data: {
      type: Sequelize.TEXT,
    },
    is_read: {
      type: Sequelize.BOOLEAN,
      defaultValue: false,
    },
  });
  return PushNotification;
};
