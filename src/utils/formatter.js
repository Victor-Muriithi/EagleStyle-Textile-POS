/**
 * Format a number as Kenyan Shilling currency
 */
export function formatCurrency(amount) {
  return `Ksh ${Number(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Format a number with commas
 */
export function formatNumber(num) {
  return Number(num).toLocaleString('en-US');
}

/**
 * Format a date string
 */
export function formatDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

/**
 * Format a date-time string
 */
export function formatDateTime(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Generate a short month label
 */
export function getMonthLabel(monthStr) {
  const [year, month] = monthStr.split('-');
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return monthNames[parseInt(month) - 1] || monthStr;
}
