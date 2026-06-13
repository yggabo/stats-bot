const { SlashCommandBuilder } = require('discord.js');
const playersService = require('../services/playersService');
const { buildEmbed } = require('../utils/embedBuilder');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('jugador')
    .setDescription('Muestra el rendimiento y estadísticas de un jugador en un partido')
    .addStringOption(option =>
      option.setName('partido')
        .setDescription('Selecciona el partido (escribe el nombre de un equipo para filtrar)')
        .setRequired(true)
        .setAutocomplete(true)
    )
    .addStringOption(option =>
      option.setName('jugador')
        .setDescription('Escribe el nombre del jugador a buscar')
        .setRequired(true)
    ),

  async execute(interaction) {
    await interaction.deferReply();

    const fixtureId = interaction.options.getString('partido');
    const queryPlayer = interaction.options.getString('jugador');

    try {
      const searchResult = await playersService.searchPlayerInFixture(fixtureId, queryPlayer);

      if (searchResult.error) {
        const errEmbed = buildEmbed({
          title: '⚠️ Búsqueda de Jugador',
          description: searchResult.error,
          color: 'warning'
        });
        return await interaction.editReply({ embeds: [errEmbed] });
      }

      const matchedPlayers = searchResult.players;
      if (!matchedPlayers || matchedPlayers.length === 0) {
        const notFoundEmbed = buildEmbed({
          title: '🔍 Jugador No Encontrado',
          description: `No se encontraron jugadores que coincidan con **"${queryPlayer}"** en este partido.`,
          color: 'warning'
        });
        return await interaction.editReply({ embeds: [notFoundEmbed] });
      }

      // We show the first match
      const selected = matchedPlayers[0];
      const player = selected.player;
      const team = selected.team;
      const stats = selected.statistics;

      // Fields preparation
      const fields = [
        { name: '⏱️ Minutos', value: `${stats.games?.minutes || 0}'`, inline: true },
        { name: '🏃‍♂️ Posición', value: `${stats.games?.position || 'N/A'}`, inline: true },
        { name: '⭐ Calificación', value: `${stats.games?.rating || 'N/A'}`, inline: true },
        
        { name: '⚽ Goles', value: `${stats.goals?.total || 0}`, inline: true },
        { name: '🎯 Asistencias', value: `${stats.goals?.assists || 0}`, inline: true },
        { name: '👟 Tiros (Al Arco)', value: `${stats.shots?.total || 0} (${stats.shots?.on || 0})`, inline: true },
        
        { name: '📋 Pases (Precisión)', value: `${stats.passes?.total || 0} (${stats.passes?.accuracy || '0%'})`, inline: true },
        { name: '⚡ Regates (Éxito)', value: `${stats.dribbles?.attempts || 0} (${stats.dribbles?.success || 0})`, inline: true },
        { name: '🛡️ Entradas / Robos', value: `${stats.tackles?.total || 0}`, inline: true },
        
        { name: '🟨 Amarillas', value: `${stats.cards?.yellow || 0}`, inline: true },
        { name: '🟥 Rojas', value: `${stats.cards?.red || 0}`, inline: true },
        { name: '🥅 Penaltis (Metidos/Cometidos)', value: `Goles: **${stats.penalty?.scored || 0}** / Fallados: **${stats.penalty?.missed || 0}**`, inline: true },
        
        { name: '⚠️ Faltas Cometidas', value: `${stats.fouls?.committed || 0}`, inline: true },
        { name: '🤕 Faltas Recibidas', value: `${stats.fouls?.drawn || 0}`, inline: true }
      ];

      // If there are other matches, add a list of alternative players
      let descriptionSuffix = '';
      if (matchedPlayers.length > 1) {
        const alternates = matchedPlayers.slice(1).map(p => p.player.name).join(', ');
        descriptionSuffix = `\n\n*(También coinciden: ${alternates.length > 150 ? alternates.substring(0, 147) + '...' : alternates}*)`;
      }

      const embed = buildEmbed({
        title: `🏃‍♂️ Rendimiento: ${player.name}`,
        description: `Equipo: **${team.name}**${descriptionSuffix}`,
        thumbnail: player.photo,
        color: 'gold',
        fields: fields
      });

      await interaction.editReply({ embeds: [embed] });

    } catch (error) {
      console.error('Error executing /jugador:', error);
      const errEmbed = buildEmbed({
        title: '❌ Error',
        description: 'Ocurrió un error al cargar las estadísticas del jugador. Por favor intenta de nuevo.',
        color: 'danger'
      });
      await interaction.editReply({ embeds: [errEmbed] });
    }
  }
};
