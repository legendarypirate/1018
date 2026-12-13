/**
 * Eager-load line items for mobile/list responses (driver app 1.0.33+).
 */
function buildDeliveryListIncludes(db) {
  const { delivery_items: DeliveryItem, goods: Good, users: User } = db;

  return [
    {
      model: User,
      as: "merchant",
      attributes: ["username"],
    },
    {
      model: DeliveryItem,
      as: "items",
      attributes: ["id", "good_id", "quantity"],
      include: [
        {
          model: Good,
          as: "good",
          attributes: ["id", "name", "image_url"],
        },
      ],
    },
  ];
}

module.exports = { buildDeliveryListIncludes };