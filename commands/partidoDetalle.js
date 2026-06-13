const { 
  SlashCommandSubcommandBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle, 
  ComponentType 
} = require('discord.js');
const fixturesService = require('../services/fixturesService');
const formatterService = require('../services/formatterService');
const { buildEmbed } = require('../utils/embedBuilder');

module.exports = {
  data: new SlashCommandSubcommandBuilder()
    .setName('detalle')
    .setDescription('Detalle completo y en profundidad de un partido (con paginación)')
    .addStringOption(option =>
      option.setName('partido')
        .setDescription('Selecciona el partido (escribe el nombre de un equipo para filtrar)')
        .setRequired(true)
        .setAutocomplete(true)
    ),

  async execute(interaction) {
    const message = await interaction.deferReply({ fetchReply: true });

    const fixtureId = interaction.options.getString('partido');

    try {
      // Parallel API calls
      const [fixtureResponse, statsResponse, eventsResponse, playersResponse, lineupsResponse] = await Promise.all([
        fixturesService.getFixtureDetails(fixtureId),
        fixturesService.getFixtureStatistics(fixtureId),
        fixturesService.getFixtureEvents(fixtureId),
        fixturesService.getFixturePlayers(fixtureId),
        fixturesService.getFixtureLineups(fixtureId)
      ]);

      const fixtureData = fixtureResponse && fixtureResponse[0];
      if (!fixtureData) {
        const errEmbed = buildEmbed({
          title: '⚠️ Partido No Encontrado',
          description: 'No se pudieron recuperar los detalles del partido. Por favor, verifica el ID.',
          color: 'warning'
        });
        return await interaction.editReply({ embeds: [errEmbed] });
      }

      const { fixture, teams, goals, score, league } = fixtureData;
      const homeName = teams.home.name;
      const awayName = teams.away.name;

      // Extract MVP & Player Ratings details
      const { ratingsText, mvp } = formatterService.formatPlayerRatings(playersResponse);

      // Generate embeds for each page
      const embeds = [];

      // PAGE 1: RESUMEN GENERAL
      let winnerName = 'Empate';
      if (teams.home.winner) winnerName = homeName;
      if (teams.away.winner) winnerName = awayName;

      const summaryText = 
        `**🏆 Competición:** ${league.name} (Temporada ${league.season})\n` +
        `**📍 Estadio:** ${fixture.venue.name}, ${fixture.venue.city}\n` +
        `**🏁 Árbitro:** ${fixture.referee || 'No especificado'}\n` +
        `**📊 Estado:** ${fixture.status.long} (${fixture.status.short})\n` +
        `**⚽ Marcador Final:** **${homeName} ${goals.home ?? 0} - ${goals.away ?? 0} ${awayName}**\n` +
        `**🌓 Marcador al Descanso:** ${homeName} ${score.halftime.home ?? 0} - ${score.halftime.away ?? 0} ${awayName}\n` +
        `**🏆 Ganador:** **${winnerName}**`;

      const mvpText = mvp 
        ? `⭐ **MVP:** **${mvp.name}** [${mvp.team}] (Rating: **${mvp.rating}**)`
        : '⭐ **MVP:** No disponible';

      embeds.push(
        buildEmbed({
          title: `📝 Resumen: ${homeName} vs ${awayName}`,
          description: `${summaryText}\n\n${mvpText}`,
          thumbnail: league.logo || teams.home.logo,
          footerText: 'Página 1/5 | ⚽ Stats Bot'
        })
      );

      // PAGE 2: ESTADÍSTICAS DE EQUIPO
      embeds.push(
        buildEmbed({
          title: `📊 Estadísticas de Equipo: ${homeName} vs ${awayName}`,
          description: formatterService.formatStats(fixtureData, statsResponse),
          thumbnail: teams.home.logo,
          footerText: 'Página 2/5 | ⚽ Stats Bot'
        })
      );

      // PAGE 3: ALINEACIONES
      const lineupsText = formatterService.formatLineups(lineupsResponse);
      embeds.push(
        buildEmbed({
          title: `📋 Alineaciones: ${homeName} vs ${awayName}`,
          description: lineupsText.length > 4096 ? lineupsText.substring(0, 4090) + '...' : lineupsText,
          thumbnail: teams.away.logo,
          footerText: 'Página 3/5 | ⚽ Stats Bot'
        })
      );

      // PAGE 4: DETALLE DE JUGADORES
      embeds.push(
        buildEmbed({
          title: `⭐ Rendimiento de Jugadores: ${homeName} vs ${awayName}`,
          description: ratingsText.length > 4096 ? ratingsText.substring(0, 4090) + '...' : ratingsText,
          thumbnail: mvp ? mvp.photo : teams.home.logo,
          footerText: 'Página 4/5 | ⚽ Stats Bot'
        })
      );

      // PAGE 5: EVENTOS CRONOLÓGICOS
      const eventsText = formatterService.formatEvents(eventsResponse);
      embeds.push(
        buildEmbed({
          title: `⏱️ Sucesos Cronológicos: ${homeName} vs ${awayName}`,
          description: eventsText.length > 4096 ? eventsText.substring(0, 4090) + '...' : eventsText,
          thumbnail: league.logo,
          footerText: 'Página 5/5 | ⚽ Stats Bot'
        })
      );

      // Current page state
      let currentPage = 0;

      // Navigation Row
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('prev_page')
          .setLabel('◀️ Anterior')
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId('next_page')
          .setLabel('▶️ Siguiente')
          .setStyle(ButtonStyle.Primary)
      );

      // Send first page
      await interaction.editReply({
        embeds: [embeds[currentPage]],
        components: [row]
      });

      // Create collector
      const collector = message.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 300000 // 5 minutes TTL
      });

      collector.on('collect', async (i) => {
        // Validate user matches interaction owner
        if (i.user.id !== interaction.user.id) {
          return await i.reply({
            content: 'No puedes usar estos botones ya que no iniciaste este comando.',
            ephemeral: true
          });
        }

        await i.deferUpdate();

        if (i.customId === 'prev_page') {
          currentPage = currentPage === 0 ? embeds.length - 1 : currentPage - 1;
        } else if (i.customId === 'next_page') {
          currentPage = currentPage === embeds.length - 1 ? 0 : currentPage + 1;
        }

        await interaction.editReply({
          embeds: [embeds[currentPage]],
          components: [row]
        });
      });

      collector.on('end', async () => {
        // Disable buttons when expired
        const disabledRow = new ActionRowBuilder().addComponents(
          row.components.map(button => ButtonBuilder.from(button).setDisabled(true))
        );
        await interaction.editReply({
          components: [disabledRow]
        }).catch(() => {});
      });

    } catch (error) {
      console.error('Error executing /partido detalle:', error);
      const errEmbed = buildEmbed({
        title: '❌ Error',
        description: 'Ocurrió un error al cargar el detalle del partido. Por favor intenta de nuevo.',
        color: 'danger'
      });
      await interaction.editReply({ embeds: [errEmbed] });
    }
  }
};
