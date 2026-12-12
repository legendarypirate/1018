module.exports = (sequelize, Sequelize) => {
    const Good = sequelize.define("good", {
      ware_id: {
        type: Sequelize.INTEGER,
      },
      merchant_id: {
        type: Sequelize.INTEGER,
        defaultValue: 0
      },
      stock: {
        type: Sequelize.INTEGER,
        defaultValue: 0
      },
      in_delivery: {
        type: Sequelize.INTEGER,
        defaultValue: 0
      },
      delivered: {
        type: Sequelize.INTEGER,
        defaultValue: 0
      },
      name: {
        type: Sequelize.STRING
      },
      price: {
        type: Sequelize.DECIMAL(10, 2),
        allowNull: false,
        defaultValue: 0,
      },
      image_url: {
        type: Sequelize.STRING(512),
        allowNull: true,
        defaultValue: null,
      },
    });
  
    return Good;
  };
  