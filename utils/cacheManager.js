const fs = require('fs-extra');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');

/**
 * Initializes a cache file if it does not exist or is corrupted.
 */
const initCacheFile = async (fileName) => {
  const filePath = path.join(DATA_DIR, `${fileName}.json`);
  await fs.ensureDir(DATA_DIR);
  if (!(await fs.pathExists(filePath))) {
    await fs.writeJson(filePath, {});
  } else {
    try {
      await fs.readJson(filePath);
    } catch {
      // Reset if corrupted
      await fs.writeJson(filePath, {});
    }
  }
};

/**
 * Ensures all required cache files exist.
 */
const initCache = async () => {
  await initCacheFile('cache');
  await initCacheFile('fixtures');
  await initCacheFile('players');
};

/**
 * Retrieves a value from the cache if it exists and has not expired.
 * @param {string} key - Cache identifier
 * @param {string} cacheFile - Target JSON file name ('cache', 'fixtures', or 'players')
 * @returns {Promise<any|null>} Cached data or null if not found/expired
 */
const get = async (key, cacheFile = 'cache') => {
  const filePath = path.join(DATA_DIR, `${cacheFile}.json`);
  try {
    const cacheData = await fs.readJson(filePath);
    const cachedItem = cacheData[key];
    if (!cachedItem) return null;

    const now = Date.now();
    if (now - cachedItem.timestamp < cachedItem.ttl) {
      return cachedItem.data;
    }
    return null;
  } catch (error) {
    console.error(`Error reading cache file ${cacheFile}:`, error);
    return null;
  }
};

/**
 * Stores a value in the cache with a specified TTL.
 * @param {string} key - Cache identifier
 * @param {any} data - Data to cache
 * @param {number} ttlMs - Time-to-live in milliseconds (default 1 hour)
 * @param {string} cacheFile - Target JSON file name ('cache', 'fixtures', or 'players')
 */
const set = async (key, data, ttlMs = 3600000, cacheFile = 'cache') => {
  const filePath = path.join(DATA_DIR, `${cacheFile}.json`);
  try {
    const cacheData = await fs.readJson(filePath).catch(() => ({}));
    cacheData[key] = {
      timestamp: Date.now(),
      ttl: ttlMs,
      data
    };
    await fs.writeJson(filePath, cacheData, { spaces: 2 });
  } catch (error) {
    console.error(`Error writing cache file ${cacheFile}:`, error);
  }
};

module.exports = {
  initCache,
  get,
  set
};
