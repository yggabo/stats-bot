const fixturesService = require('../services/fixturesService');

/**
 * Generates autocomplete suggestions for Slash Commands, matching search inputs
 * against team names or league name.
 * 
 * @param {string} query - What the user is typing
 * @returns {Promise<Array<{name: string, value: string}>>} List of suggestions for Discord
 */
const getAutocompleteChoices = async (query) => {
  try {
    const fixtures = await fixturesService.searchFixtures(query);
    if (!fixtures || fixtures.length === 0) {
      return [];
    }

    const choices = fixtures.map(item => {
      const home = item.teams.home.name;
      const away = item.teams.away.name;
      const league = item.league.name;
      const date = item.fixture.date;

      let timeStr = '';
      try {
        const d = new Date(date);
        const hours = String(d.getHours()).padStart(2, '0');
        const minutes = String(d.getMinutes()).padStart(2, '0');
        timeStr = `${hours}:${minutes}`;
      } catch {
        timeStr = '??:??';
      }

      // Format: Home vs Away | League (HH:MM)
      const name = `${home} vs ${away} | ${league} (${timeStr})`;
      
      // Enforce Discord's 100-character name limit
      const truncatedName = name.length > 100 ? name.substring(0, 97) + '...' : name;

      return {
        name: truncatedName,
        value: String(item.fixture.id)
      };
    });

    // Return maximum of 25 options (Discord limit)
    return choices.slice(0, 25);
  } catch (error) {
    console.error('Error generating autocomplete choices:', error);
    return [];
  }
};

module.exports = {
  getAutocompleteChoices
};
