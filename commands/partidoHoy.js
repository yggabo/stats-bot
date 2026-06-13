const { SlashCommandSubcommandBuilder } = require('discord.js');
const fixturesService = require('../services/fixturesService');
const { buildEmbed } = require('../utils/embedBuilder');

module.exports = {
  data: new SlashCommandSubcommandBuilder()
    .setName('hoy')
    .setDescription('Muestra la lista de partidos programados para hoy'),
  
  async execute(interaction) {
    await interaction.deferReply();

    try {
      const todayFixtures = await fixturesService.getTodayFixtures();
      
      if (!todayFixtures || todayFixtures.length === 0) {
        const embed = buildEmbed({
          title: '⚽ Partidos de hoy',
          description: 'No hay partidos programados para hoy.',
          color: 'warning'
        });
        return await interaction.editReply({ embeds: [embed] });
      }

      const fields = todayFixtures.map(item => {
        const home = item.teams.home.name;
        const away = item.teams.away.name;
        const league = item.league.name;
        const dateStr = item.fixture.date;
        const status = item.fixture.status.long || 'Programado';
        
        let timeStr = '';
        try {
          const d = new Date(dateStr);
          const hours = String(d.getHours()).padStart(2, '0');
          const minutes = String(d.getMinutes()).padStart(2, '0');
          timeStr = `${hours}:${minutes}`;
        } catch {
          timeStr = '??:??';
        }

        const scoreText = (item.goals.home !== null && item.goals.away !== null)
          ? `[${item.goals.home} - ${item.goals.away}]`
          : '';

        return {
          name: `⚽ ${home} vs ${away} ${scoreText}`,
          value: `🏆 *${league}*\n⏰ Hora: **${timeStr}**\n📊 Estado: **${status}**\n🆔 ID: \`${item.fixture.id}\``,
          inline: false
        };
      });

      // Split fields into chunks of 25 if needed (Discord embed limit is 25 fields)
      // Usually today's match list will fit in one embed
      const embed = buildEmbed({
        title: '⚽ Partidos de hoy',
        description: `Se han encontrado **${todayFixtures.length}** partidos para el día de hoy.`,
        color: 'primary',
        fields: fields.slice(0, 25)
      });

      await interaction.editReply({ embeds: [embed] });

    } catch (error) {
      console.error('Error executing /partido hoy:', error);
      const errEmbed = buildEmbed({
        title: '❌ Error',
        description: 'Ocurrió un error al consultar los partidos de hoy. Por favor intenta de nuevo.',
        color: 'danger'
      });
      await interaction.editReply({ embeds: [errEmbed] });
    }
  }
};
