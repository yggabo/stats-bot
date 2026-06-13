const fixturesService = require('./fixturesService');
const { normalizeText } = require('../utils/helpers');

/**
 * Searches for a player in a specific fixture.
 * Matches exact name first, then partial matches. Case-insensitive.
 * @param {string|number} fixtureId
 * @param {string} queryName
 * @returns {Promise<{error?: string, players?: Array<object>}>} Search result
 */
async function searchPlayerInFixture(fixtureId, queryName) {
  const playersData = await fixturesService.getFixturePlayers(fixtureId);
  if (!playersData || playersData.length === 0) {
    return { error: 'No se encontraron datos de jugadores para este partido.' };
  }

  const normalizedQuery = normalizeText(queryName);
  const matchedPlayers = [];

  for (const teamObj of playersData) {
    const team = teamObj.team;
    for (const playerObj of teamObj.players) {
      const player = playerObj.player;
      const statistics = playerObj.statistics[0] || {};
      
      const normalizedPlayerName = normalizeText(player.name);
      
      if (normalizedPlayerName.includes(normalizedQuery)) {
        matchedPlayers.push({
          team,
          player,
          statistics
        });
      }
    }
  }

  // Check if there's an exact match in the matched array
  const exactMatch = matchedPlayers.find(p => normalizeText(p.player.name) === normalizedQuery);
  if (exactMatch) {
    return { players: [exactMatch] };
  }

  return { players: matchedPlayers };
}

module.exports = {
  searchPlayerInFixture
};
