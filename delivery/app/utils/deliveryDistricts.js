const DISTRICT_NAMES = {
  1: "Баянзүрх",
  2: "Хан-Уул",
  3: "Сүхбаатар",
  4: "Чингэлтэй",
  5: "Сонгинохайрхан",
  6: "Баянгол",
  7: "Орон нутаг",
};

function normalizeDistrictText(text) {
  return String(text || "")
    .trim()
    .toLowerCase()
    .replace(/ё/g, "е");
}

/** Match district ids from free-text (partial name). */
function districtIdsFromSearchText(text) {
  const q = normalizeDistrictText(text);
  if (!q) return [];
  const ids = [];
  for (const [id, name] of Object.entries(DISTRICT_NAMES)) {
    const n = normalizeDistrictText(name);
    if (n.includes(q) || q.includes(n)) {
      ids.push(Number(id));
    }
  }
  return ids;
}

function distIdWhereClause(distId, Op) {
  const parsed = parseInt(distId, 10);
  if (Number.isNaN(parsed)) return null;
  if (parsed === 7) {
    return {
      [Op.or]: [{ dist_id: 7 }, { dist_id: null }, { is_rural: true }],
    };
  }
  return { dist_id: parsed };
}

module.exports = {
  DISTRICT_NAMES,
  districtIdsFromSearchText,
  distIdWhereClause,
};