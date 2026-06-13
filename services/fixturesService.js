const api = require('./apiFootball');
const cacheManager = require('../utils/cacheManager');
const { getLocalDateString } = require('../utils/helpers');

/**
 * Generic helper to fetch cached data or perform API call
 */
async function getCachedOrFetch(cacheKey, endpoint, params, cacheFile = 'fixtures') {
  const cachedData = await cacheManager.get(cacheKey, cacheFile);
  if (cachedData) {
    return cachedData;
  }

  try {
    const response = await api.get(endpoint, { params });
    // Check if response has errors or warning messages
    if (response.data.errors && Object.keys(response.data.errors).length > 0) {
      console.warn(`API-Football reported errors for ${endpoint}:`, response.data.errors);
    }
    const apiData = response.data.response || [];
    
    // Cache the response with 1 hour TTL (3,600,000 ms)
    await cacheManager.set(cacheKey, apiData, 3600000, cacheFile);
    return apiData;
  } catch (error) {
    console.error(`Error calling API-Football (${endpoint}) for ${cacheKey}:`, error.message);
    return null;
  }
}

/**
 * Fetches fixtures for a specific date (YYYY-MM-DD) and filters ONLY World Cup matches (League ID: 1)
 */
async function getFixturesByDate(date) {
  const cacheKey = `fixtures_date_${date}`;
  
  // Check cache first
  const cachedData = await cacheManager.get(cacheKey, 'fixtures');
  if (cachedData) {
    return cachedData;
  }

  try {
    const response = await api.get('/fixtures', { params: { date } });
    if (response.data.errors && Object.keys(response.data.errors).length > 0) {
      console.warn(`API-Football reported errors for /fixtures on date ${date}:`, response.data.errors);
    }
    const apiData = response.data.response || [];
    
    // Filter exclusively for World Cup (League ID 1)
    const wcFixtures = apiData.filter(item => item.league && item.league.id === 1);
    
    // Cache only the filtered World Cup matches
    await cacheManager.set(cacheKey, wcFixtures, 3600000, 'fixtures');
    return wcFixtures;
  } catch (error) {
    console.error(`Error calling API-Football (/fixtures) for ${cacheKey}:`, error.message);
    return [];
  }
}

/**
 * Gets fixtures played today
 */
async function getTodayFixtures() {
  const today = getLocalDateString(0);
  return getFixturesByDate(today);
}

/**
 * Gets fixtures from yesterday, today, and the next 3 days (5-day window)
 */
async function getRecentFixtures() {
  const dates = [
    getLocalDateString(-1), // Yesterday
    getLocalDateString(0),  // Today
    getLocalDateString(1),  // Tomorrow
    getLocalDateString(2),  // Day +2
    getLocalDateString(3)   // Day +3
  ];

  let merged = [];
  for (const date of dates) {
    const res = await getFixturesByDate(date);
    if (res && Array.isArray(res)) {
      merged = merged.concat(res);
    }
    // 200ms sleep delay to prevent rapid concurrency blocks on API key
    await new Promise(resolve => setTimeout(resolve, 200));
  }

  // Deduplicate and sort by date/timestamp
  const seenIds = new Set();
  const uniqueFixtures = [];
  for (const item of merged) {
    if (item && item.fixture && !seenIds.has(item.fixture.id)) {
      seenIds.add(item.fixture.id);
      uniqueFixtures.push(item);
    }
  }

  return uniqueFixtures.sort((a, b) => a.fixture.timestamp - b.fixture.timestamp);
}

/**
 * Searches recent fixtures based on home/away team names or league name
 */
async function searchFixtures(query) {
  const recent = await getRecentFixtures();
  if (!recent || recent.length === 0) return [];
  
  if (!query) {
    return recent;
  }

  const { normalizeText } = require('../utils/helpers');
  const normalizedQuery = normalizeText(query);

  return recent.filter(item => {
    const home = normalizeText(item.teams.home.name);
    const away = normalizeText(item.teams.away.name);
    const league = normalizeText(item.league.name);
    return home.includes(normalizedQuery) || away.includes(normalizedQuery) || league.includes(normalizedQuery);
  });
}

/**
 * Gets basic fixture details by ID
 */
async function getFixtureDetails(fixtureId) {
  return getCachedOrFetch(`fixture_info_${fixtureId}`, '/fixtures', { id: fixtureId }, 'fixtures');
}

/**
 * Gets fixture team statistics by ID
 */
async function getFixtureStatistics(fixtureId) {
  return getCachedOrFetch(`fixture_stats_${fixtureId}`, '/fixtures/statistics', { fixture: fixtureId }, 'fixtures');
}

/**
 * Gets fixture events by ID
 */
async function getFixtureEvents(fixtureId) {
  return getCachedOrFetch(`fixture_events_${fixtureId}`, '/fixtures/events', { fixture: fixtureId }, 'fixtures');
}

/**
 * Gets fixture lineups by ID
 */
async function getFixtureLineups(fixtureId) {
  return getCachedOrFetch(`fixture_lineups_${fixtureId}`, '/fixtures/lineups', { fixture: fixtureId }, 'fixtures');
}

/**
 * Gets player statistics for a fixture (caches in players.json)
 */
async function getFixturePlayers(fixtureId) {
  return getCachedOrFetch(`fixture_players_${fixtureId}`, '/fixtures/players', { fixture: fixtureId }, 'players');
}

module.exports = {
  getFixturesByDate,
  getTodayFixtures,
  getRecentFixtures,
  searchFixtures,
  getFixtureDetails,
  getFixtureStatistics,
  getFixtureEvents,
  getFixtureLineups,
  getFixturePlayers
};
