module.exports = (sequelize, Sequelize) => {
  const DriverReportCash = sequelize.define(
    "driver_report_cash",
    {
      driver_id: {
        type: Sequelize.INTEGER,
        allowNull: false,
      },
      start_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      end_date: {
        type: Sequelize.DATEONLY,
        allowNull: false,
      },
      cash: {
        type: Sequelize.DECIMAL(12, 2),
        allowNull: false,
        defaultValue: 0,
      },
    },
    {
      indexes: [
        {
          unique: true,
          fields: ["driver_id", "start_date", "end_date"],
        },
      ],
    }
  );

  return DriverReportCash;
};