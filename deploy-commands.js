const { REST, Routes, SlashCommandBuilder } = require('discord.js');
require('dotenv').config();

const commands = [
  new SlashCommandBuilder()
    .setName('partido')
    .setDescription('Comandos relacionados con partidos de fútbol')
    .addSubcommand(subcommand =>
      subcommand
        .setName('hoy')
        .setDescription('Muestra la lista de partidos programados para hoy')
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('revisar')
        .setDescription('Revisión optimizada para verificar predicciones de un partido')
        .addStringOption(option =>
          option.setName('partido')
            .setDescription('Selecciona el partido (escribe el nombre de un equipo para filtrar)')
            .setRequired(true)
            .setAutocomplete(true)
        )
    )
    .addSubcommand(subcommand =>
      subcommand
        .setName('detalle')
        .setDescription('Detalle completo y en profundidad de un partido (con paginación)')
        .addStringOption(option =>
          option.setName('partido')
            .setDescription('Selecciona el partido (escribe el nombre de un equipo para filtrar)')
            .setRequired(true)
            .setAutocomplete(true)
        )
    ),

  new SlashCommandBuilder()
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
    )
].map(command => command.toJSON());

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`Iniciando el registro de ${commands.length} comandos slash (/) de aplicación.`);

    const data = await rest.put(
      Routes.applicationCommands(process.env.CLIENT_ID),
      { body: commands }
    );

    console.log(`Se registraron exitosamente ${data.length} comandos slash (/) de aplicación.`);
  } catch (error) {
    console.error('Error al registrar comandos:', error);
  }
})();
