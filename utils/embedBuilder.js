const { EmbedBuilder } = require('discord.js');

const PALETTE = {
  primary: '#5865F2',   // Discord Blurple
  success: '#2ecc71',   // Green
  danger: '#e74c3c',    // Red
  warning: '#f1c40f',   // Yellow
  dark: '#1e1f22',      // Elegant very dark theme
  info: '#3498db',      // Blue
  gold: '#f39c12'       // Gold for MVPs
};

/**
 * Creates a configured EmbedBuilder with project style configurations.
 * @param {object} options
 * @param {string} [options.title]
 * @param {string} [options.description]
 * @param {string} [options.color] - Hex color or PALETTE key name
 * @param {string} [options.thumbnail]
 * @param {string} [options.image]
 * @param {Array<object>} [options.fields]
 * @param {string} [options.footerText]
 * @returns {EmbedBuilder}
 */
const buildEmbed = ({
  title,
  description,
  color = 'primary',
  thumbnail,
  image,
  fields = [],
  footerText = '⚽ Stats Bot | Football Data'
} = {}) => {
  const embedColor = PALETTE[color] || color;

  const embed = new EmbedBuilder()
    .setColor(embedColor)
    .setTimestamp();

  if (title) embed.setTitle(title);
  if (description) embed.setDescription(description);
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (image) embed.setImage(image);
  if (fields && fields.length > 0) embed.addFields(fields);
  if (footerText) embed.setFooter({ text: footerText });

  return embed;
};

module.exports = {
  buildEmbed,
  PALETTE
};
