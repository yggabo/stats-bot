const { Client, GatewayIntentBits, Collection } = require('discord.js');
const cacheManager = require('./utils/cacheManager');
const autocompleteHelper = require('./utils/autocomplete');
require('dotenv').config();

// Create a new client instance
const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// Set up subcommand routing
const partidoHoy = require('./commands/partidoHoy');
const partidoRevisar = require('./commands/partidoRevisar');
const partidoDetalle = require('./commands/partidoDetalle');
const jugadorCmd = require('./commands/jugador');

const partidoSubcommands = {
  hoy: partidoHoy,
  revisar: partidoRevisar,
  detalle: partidoDetalle
};

// When the client is ready, run this code (only once)
client.once('ready', async () => {
  console.log(`¡Bot listo! Conectado como ${client.user.tag}`);
  
  // Initialize the JSON local cache directories
  try {
    await cacheManager.initCache();
    console.log('Sistema de caché local JSON inicializado.');
  } catch (error) {
    console.error('Error inicializando el sistema de caché:', error);
  }
});

// Handle interactions
client.on('interactionCreate', async (interaction) => {
  // Handle autocomplete interactions
  if (interaction.isAutocomplete()) {
    const focusedOption = interaction.options.getFocused(true);

    if (focusedOption.name === 'partido') {
      try {
        const choices = await autocompleteHelper.getAutocompleteChoices(focusedOption.value);
        await interaction.respond(choices);
      } catch (error) {
        console.error('Error al responder a la interacción de autocomplete:', error);
      }
    }
    return;
  }

  // Handle slash command interactions
  if (interaction.isChatInputCommand()) {
    const { commandName } = interaction;

    if (commandName === 'partido') {
      const subcommand = interaction.options.getSubcommand();
      const handler = partidoSubcommands[subcommand];

      if (handler) {
        try {
          await handler.execute(interaction);
        } catch (error) {
          console.error(`Error al ejecutar /partido ${subcommand}:`, error);
          const responsePayload = { content: 'Hubo un error al ejecutar este comando.', ephemeral: true };
          if (interaction.deferred || interaction.replied) {
            await interaction.followUp(responsePayload).catch(() => {});
          } else {
            await interaction.reply(responsePayload).catch(() => {});
          }
        }
      }
    } else if (commandName === 'jugador') {
      try {
        await jugadorCmd.execute(interaction);
      } catch (error) {
        console.error('Error al ejecutar /jugador:', error);
        const responsePayload = { content: 'Hubo un error al ejecutar este comando.', ephemeral: true };
        if (interaction.deferred || interaction.replied) {
          await interaction.followUp(responsePayload).catch(() => {});
        } else {
          await interaction.reply(responsePayload).catch(() => {});
        }
      }
    }
  }
});

// Login to Discord
if (!process.env.DISCORD_TOKEN) {
  console.error('ERROR: El token de Discord (DISCORD_TOKEN) no está configurado en .env.');
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN).catch(error => {
  console.error('Error al iniciar sesión en Discord:', error);
});
