const { normalizeText } = require('../utils/helpers');

/**
 * Safely parses a statistic value (removes % and converts to number)
 */
const parseStatValue = (val) => {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'string') {
    return parseInt(val.replace(/%/g, ''), 10) || 0;
  }
  return val;
};

/**
 * Helper to index team stats by type
 */
const getTeamStats = (statsData, teamId) => {
  if (!statsData || !Array.isArray(statsData)) return {};
  const teamRecord = statsData.find(t => t.team && t.team.id === teamId);
  if (!teamRecord || !teamRecord.statistics) return {};
  
  const statsObj = {};
  for (const stat of teamRecord.statistics) {
    statsObj[stat.type] = stat.value;
  }
  return statsObj;
};

/**
 * Analyzes fixture events and stats to run rapid validations for bingos
 */
const runRapidValidations = (fixture, stats, events) => {
  const homeGoals = fixture.goals.home !== null ? fixture.goals.home : 0;
  const awayGoals = fixture.goals.away !== null ? fixture.goals.away : 0;
  const totalGoals = homeGoals + awayGoals;

  // Teams stats
  const homeId = fixture.teams.home.id;
  const awayId = fixture.teams.away.id;
  const homeStats = getTeamStats(stats, homeId);
  const awayStats = getTeamStats(stats, awayId);

  const homeCorners = parseStatValue(homeStats['Corner Kicks']);
  const awayCorners = parseStatValue(awayStats['Corner Kicks']);
  const totalCorners = homeCorners + awayCorners;

  // Halftime
  const htHome = fixture.score.halftime.home;
  const htAway = fixture.score.halftime.away;
  const isHalftimeDraw = htHome !== null && htAway !== null && htHome === htAway;

  // Events checks
  const safeEvents = Array.isArray(events) ? events : [];

  // BTTS (Both Teams To Score)
  const btts = homeGoals > 0 && awayGoals > 0;

  // Penalties
  const hasPenalty = safeEvents.some(e => {
    const type = (e.type || '').toLowerCase();
    const detail = (e.detail || '').toLowerCase();
    const comment = (e.comments || '').toLowerCase();
    return type.includes('penalty') || detail.includes('penalty') || comment.includes('penalty');
  });

  // VAR
  const hasVar = safeEvents.some(e => {
    const type = (e.type || '').toLowerCase();
    const detail = (e.detail || '').toLowerCase();
    const comment = (e.comments || '').toLowerCase();
    return type === 'var' || detail.includes('var') || comment.includes('var');
  });

  // Red Card
  const hasRedCard = safeEvents.some(e => {
    const type = (e.type || '').toLowerCase();
    const detail = (e.detail || '').toLowerCase();
    return type === 'card' && (detail.includes('red') || detail.includes('second yellow'));
  });

  // Goal times
  const goalEvents = safeEvents.filter(e => e.type && e.type.toLowerCase() === 'goal' && e.detail && !e.detail.toLowerCase().includes('missed'));
  const goalBefore20 = goalEvents.some(e => e.time && e.time.elapsed <= 20);
  const goalBefore10 = goalEvents.some(e => e.time && e.time.elapsed <= 10);

  return {
    goalsOver2: totalGoals > 2,
    goalsOver3: totalGoals > 3,
    cornersOver8: totalCorners > 8,
    cornersOver10: totalCorners > 10,
    btts,
    penalty: hasPenalty,
    var: hasVar,
    redCard: hasRedCard,
    halftimeDraw: isHalftimeDraw,
    goalBefore20,
    goalBefore10
  };
};

/**
 * Formats events into a clean timeline
 */
const formatEvents = (events) => {
  if (!events || !Array.isArray(events) || events.length === 0) return 'No se registraron eventos en este partido.';
  
  return events.map(e => {
    const time = e.time.elapsed + (e.time.extra ? `+${e.time.extra}` : '') + "'";
    const type = e.type.toLowerCase();
    const teamName = e.team.name;
    const player = e.player.name || 'Jugador';
    
    if (type === 'goal') {
      const isOwnGoal = e.detail.toLowerCase().includes('own goal');
      const isPen = e.detail.toLowerCase().includes('penalty');
      const suffix = isOwnGoal ? ' (Gol en Contra)' : (isPen ? ' (Penalti)' : '');
      const assist = e.assist && e.assist.name ? ` (Asist: ${e.assist.name})` : '';
      return `⚽ **${time}** - **Gol** de **${player}** [${teamName}]${suffix}${assist}`;
    }
    
    if (type === 'card') {
      const isRed = e.detail.toLowerCase().includes('red') || e.detail.toLowerCase().includes('second yellow');
      const emoji = isRed ? '🟥' : '🟨';
      const cardType = isRed ? 'Tarjeta Roja' : 'Tarjeta Amarilla';
      return `${emoji} **${time}** - **${cardType}** para **${player}** [${teamName}]`;
    }
    
    if (type === 'subst') {
      const subIn = e.assist && e.assist.name ? e.assist.name : 'Entra';
      return `🔄 **${time}** - **Sustitución** [${teamName}]: Sale **${player}** / Entra **${subIn}**`;
    }
    
    if (type === 'var') {
      return `🖥️ **${time}** - **VAR** [${teamName}]: ${e.detail} (${e.comments || ''})`;
    }
    
    return `🔹 **${time}** - ${e.type}: ${player} [${teamName}]`;
  }).join('\n');
};

/**
 * Formats team stats side by side
 */
const formatStats = (fixture, statsData) => {
  if (!statsData || !Array.isArray(statsData) || statsData.length === 0) {
    return 'Estadísticas no disponibles.';
  }

  const homeId = fixture.teams.home.id;
  const awayId = fixture.teams.away.id;
  const homeStats = getTeamStats(statsData, homeId);
  const awayStats = getTeamStats(statsData, awayId);

  const statTypes = [
    { label: 'Posesión', key: 'Ball Possession', default: '0%' },
    { label: 'Tiros Totales', key: 'Total Shots', default: 0 },
    { label: 'Tiros al Arco', key: 'Shots on Goal', default: 0 },
    { label: 'Tiros Desviados', key: 'Shots off Goal', default: 0 },
    { label: 'Faltas', key: 'Fouls', default: 0 },
    { label: 'Córners', key: 'Corner Kicks', default: 0 },
    { label: 'Pases Totales', key: 'Total passes', default: 0 },
    { label: 'Precisión Pases', key: 'Passes %', default: '0%' }
  ];

  let output = '```\n';
  output += `${fixture.teams.home.name.substring(0, 15).padEnd(15)} | Estadística | ${fixture.teams.away.name.substring(0, 15).padEnd(15)}\n`;
  output += '-------------------------------------------------\n';
  
  for (const stat of statTypes) {
    const homeVal = homeStats[stat.key] !== undefined && homeStats[stat.key] !== null ? homeStats[stat.key] : stat.default;
    const awayVal = awayStats[stat.key] !== undefined && awayStats[stat.key] !== null ? awayStats[stat.key] : stat.default;
    
    const hStr = String(homeVal).padStart(15);
    const labelStr = stat.label.padEnd(12);
    const aStr = String(awayVal).padEnd(15);
    
    output += `${hStr} | ${labelStr} | ${aStr}\n`;
  }
  output += '```';
  return output;
};

/**
 * Formats lineups
 */
const formatLineups = (lineupsData) => {
  if (!lineupsData || !Array.isArray(lineupsData) || lineupsData.length === 0) {
    return 'Alineaciones no disponibles.';
  }

  let output = '';
  for (const teamLineup of lineupsData) {
    const teamName = teamLineup.team.name;
    const formation = teamLineup.formation || 'N/A';
    const coach = teamLineup.coach.name || 'N/A';
    
    output += `**⚽ ${teamName} (${formation})**\n`;
    output += `*Entrenador:* ${coach}\n\n`;
    
    output += '**Titulares:**\n';
    const xi = teamLineup.startXI.map(p => `#${p.player.number || '?'} ${p.player.name} (${p.player.pos || '?'})`).join('\n');
    output += xi + '\n\n';
    
    output += '**Suplentes:**\n';
    const subs = teamLineup.substitutes.map(p => `#${p.player.number || '?'} ${p.player.name} (${p.player.pos || '?'})`).join('\n');
    output += subs + '\n';
    output += '\n=========================\n\n';
  }
  return output;
};

/**
 * Formats player performance ratings
 */
const formatPlayerRatings = (playersData) => {
  if (!playersData || !Array.isArray(playersData) || playersData.length === 0) {
    return { ratingsText: 'Estadísticas individuales de jugadores no disponibles.', mvp: null };
  }

  let mvp = null;
  let maxRating = 0;
  let output = '';

  for (const teamData of playersData) {
    const teamName = teamData.team.name;
    output += `**⚽ ${teamName}**\n`;
    
    const playersList = teamData.players.map(p => {
      const stats = p.statistics[0] || {};
      const ratingStr = stats.games.rating || 'N/A';
      const rating = parseFloat(ratingStr) || 0;
      const mins = stats.games.minutes || 0;
      
      if (rating > maxRating) {
        maxRating = rating;
        mvp = {
          name: p.player.name,
          team: teamName,
          rating: ratingStr,
          photo: p.player.photo
        };
      }
      
      return `${p.player.name} (${ratingStr}) - ${mins}'`;
    }).join(', ');
    
    output += playersList + '\n\n';
  }

  return { ratingsText: output, mvp };
};

module.exports = {
  runRapidValidations,
  formatEvents,
  formatStats,
  formatLineups,
  formatPlayerRatings
};
