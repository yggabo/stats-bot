const { SlashCommandSubcommandBuilder } = require('discord.js');
const fixturesService = require('../services/fixturesService');
const formatterService = require('../services/formatterService');
const { buildEmbed } = require('../utils/embedBuilder');

module.exports = {
  data: new SlashCommandSubcommandBuilder()
    .setName('revisar')
    .setDescription('Revisión optimizada para verificar predicciones de un partido')
    .addStringOption(option =>
      option.setName('partido')
        .setDescription('Selecciona el partido (escribe el nombre de un equipo para filtrar)')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const fixtureId = interaction.options.getString('partido');

    try {
      // Fetch details in parallel
      const [fixtureResponse, statsResponse, eventsResponse] = await Promise.all([
        fixturesService.getFixtureDetails(fixtureId),
        fixturesService.getFixtureStatistics(fixtureId),
        fixturesService.getFixtureEvents(fixtureId)
      ]);

      const fixtureData = fixtureResponse && fixtureResponse[0];
      
      if (!fixtureData) {
        const errEmbed = buildEmbed({
          title: '⚠️ Partido No Encontrado',
          description: 'No se pudieron recuperar los detalles para el partido seleccionado o el ID no existe en la API.',
          color: 'warning'
        });
        return await interaction.editReply({ embeds: [errEmbed] });
      }

      const fixture = fixtureData.fixture;
      const teams = fixtureData.teams;
      const goals = fixtureData.goals;
      const score = fixtureData.score;
      const league = fixtureData.league;

      // Run rapid validations
      const validations = formatterService.runRapidValidations(fixtureData, statsResponse, eventsResponse);

      // Construct Result details
      const homeName = teams.home.name;
      const awayName = teams.away.name;
      const homeGoals = goals.home !== null ? goals.home : 0;
      const awayGoals = goals.away !== null ? goals.away : 0;
      const halftimeHome = score.halftime.home !== null ? score.halftime.home : 0;
      const halftimeAway = score.halftime.away !== null ? score.halftime.away : 0;

      let matchWinner = 'Empate';
      if (teams.home.winner) matchWinner = homeName;
      if (teams.away.winner) matchWinner = awayName;

      const resultDescription = 
        `**Resultado Final:** **${homeName} ${homeGoals} - ${awayGoals} ${awayName}**\n` +
        `**Resultado Descanso:** ${homeName} ${halftimeHome} - ${halftimeAway} ${awayName}\n` +
        `**Ganador:** ${matchWinner}\n` +
        `**Estado del Partido:** ${fixture.status.long} (${fixture.status.short})`;

      // Formatted Statistics
      const formattedStats = formatterService.formatStats(fixtureData, statsResponse);

      // Formatted Key Events
      const formattedEvents = formatterService.formatEvents(eventsResponse);

      // Validaciones Checklist String (mostrar únicamente las condiciones que se cumplieron)
      const valChecklistArray = [];
      if (validations.goalsOver2) valChecklistArray.push(`• Más de 2 goles (${homeGoals + awayGoals})`);
      if (validations.goalsOver3) valChecklistArray.push(`• Más de 3 goles (${homeGoals + awayGoals})`);
      if (validations.cornersOver8) valChecklistArray.push(`• Más de 8 córners`);
      if (validations.cornersOver10) valChecklistArray.push(`• Más de 10 córners`);
      if (validations.btts) valChecklistArray.push(`• Ambos equipos marcaron (BTTS)`);
      if (validations.penalty) valChecklistArray.push(`• Hubo penalti`);
      if (validations.var) valChecklistArray.push(`• Hubo VAR`);
      if (validations.redCard) valChecklistArray.push(`• Hubo tarjeta roja`);
      if (validations.halftimeDraw) valChecklistArray.push(`• Empate al descanso (${halftimeHome}-${halftimeAway})`);
      if (validations.goalBefore20) valChecklistArray.push(`• Gol antes del minuto 20`);
      if (validations.goalBefore10) valChecklistArray.push(`• Gol antes del minuto 10`);

      const valChecklist = valChecklistArray.length > 0 
        ? valChecklistArray.join('\n') 
        : '• Ninguna validación rápida se cumplió.';

      const embed = buildEmbed({
        title: `🔍 Revisión de Partido: ${homeName} vs ${awayName}`,
        description: `Competición: **${league.name}**\nÁrbitro: **${fixture.referee || 'No especificado'}**`,
        thumbnail: league.logo || teams.home.logo,
        color: 'info',
        fields: [
          {
            name: '📊 Marcador y Ganador',
            value: resultDescription,
            inline: false
          },
          {
            name: '📋 Validaciones Rápidas (Bingo)',
            value: valChecklist,
            inline: false
          },
          {
            name: '📈 Estadísticas de Equipos',
            value: formattedStats,
            inline: false
          },
          {
            name: '⏱️ Eventos del Partido',
            value: formattedEvents.length > 1024 ? formattedEvents.substring(0, 1020) + '...' : formattedEvents,
            inline: false
          }
        ]
      });

      await interaction.editReply({ embeds: [embed] });

    } catch (error) {
      console.error('Error executing /partido revisar:', error);
      const errEmbed = buildEmbed({
        title: '❌ Error',
        description: 'Ocurrió un error al cargar la revisión del partido. Por favor intenta de nuevo.',
        color: 'danger'
      });
      await interaction.editReply({ embeds: [errEmbed] });
    }
  }
};
