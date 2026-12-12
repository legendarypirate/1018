// seedPermissions.js

const db = require("../models");
const Permission = db.permissions;
const RolePermission = db.role_permissions;

const ADMIN_ROLE_ID = 1;
const modules = ['delivery', 'order', 'product','good','user','settings','role','warehouse','status','log','dashboard','region','notification','reports'];
const actions = ['create', 'view', 'update', 'delete','allocate','excel_import','manage'];

(async () => {
  try {
    for (const moduleName of modules) {
      for (const action of actions) {
        const existing = await Permission.findOne({
          where: {
            module: moduleName,
            action: `${action}_${moduleName}`,
          },
        });

        if (!existing) {
          await Permission.create({
            module: moduleName,
            action: `${action}_${moduleName}`,
            description: `${action} ${moduleName}`,
          });
          console.log(`✅ Created permission: ${action}_${moduleName}`);
        } else {
          console.log(`✔️ Already exists: ${action}_${moduleName}`);
        }
      }
    }

    const all = await Permission.findAll({ attributes: ['id'], order: [['id', 'ASC']] });
    await RolePermission.destroy({ where: { role_id: ADMIN_ROLE_ID } });
    if (all.length) {
      await RolePermission.bulkCreate(
        all.map((p) => ({
          role_id: ADMIN_ROLE_ID,
          permission_id: p.id,
        })),
      );
    }
    console.log(`✅ Assigned ${all.length} permissions to admin role (role_id=${ADMIN_ROLE_ID})`);
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
