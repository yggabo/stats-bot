/**
 * Normalizes strings by converting to lowercase, trimming, and removing diacritics (accents).
 * @param {string} str - String to normalize
 * @returns {string} Normalized string
 */
const normalizeText = (str) => {
  if (typeof str !== 'string') return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

/**
 * Returns the local date string in YYYY-MM-DD format with an optional day offset.
 * @param {number} offsetDays - Number of days offset (positive or negative)
 * @returns {string} Date string in YYYY-MM-DD format
 */
const getLocalDateString = (offsetDays = 0) => {
  const d = new Date();
  if (offsetDays !== 0) {
    d.setDate(d.getDate() + offsetDays);
  }
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

module.exports = {
  normalizeText,
  getLocalDateString
};
