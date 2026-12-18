// Client-side CSV download helper
export const downloadCSV = (filename, headers, rows) => {
  const esc = (v) => {
    let s = String(v ?? "");
    // Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) for
    // non-numeric values so Excel treats them as literal text.
    if (/^[=+\-@\t\r]/.test(s) && isNaN(Number(s))) s = "'" + s;
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
};
