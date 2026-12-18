export const formatINR = (value) => {
  if (value === null || value === undefined || isNaN(value)) return "₹ 0";
  return (
    "₹ " +
    Number(value).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
      minimumFractionDigits: 0,
    })
  );
};

export const formatNumber = (value) => {
  if (value === null || value === undefined || isNaN(value)) return "0";
  return Number(value).toLocaleString("en-IN", { maximumFractionDigits: 2 });
};

export const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  try {
    const d = new Date(dateStr);
    return d.toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
};
