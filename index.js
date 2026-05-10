import {
  Client,
  GatewayIntentBits,
  Events,
  EmbedBuilder,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  type Message,
  type TextChannel,
  type Guild,
  type ChatInputCommandInteraction,
} from "discord.js";
import { logger } from "./lib/logger";
import { db, shinyTimeoutsTable, timeoutPokemonTable } from "@workspace/db";
import { eq, desc, ilike } from "drizzle-orm";

const MYUU_BOT_ID = "438057969251254293";
const TIMEOUT_DURATION_MS = 20 * 1000;

interface EncounterCache {
  pokemonName: string;
  isShiny: boolean;
  timestamp: number;
}
const encounterCache = new Map<string, EncounterCache>();
const CACHE_TTL_MS = 5 * 60 * 1000;

const commands = [
  new SlashCommandBuilder()
    .setName("shiny-leaderboard")
    .setDescription("Show who has been timed out the most for finding shinies on Myuu"),

  new SlashCommandBuilder()
    .setName("timeout-add")
    .setDescription("Add a Pokémon to the timeout list (mods only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addStringOption((o) =>
      o.setName("pokemon").setDescription("Pokémon name to add").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("timeout-remove")
    .setDescription("Remove a Pokémon from the timeout list (mods only)")
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
    .addStringOption((o) =>
      o.setName("pokemon").setDescription("Pokémon name to remove").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("timeout-list")
    .setDescription("Show all Pokémon currently on the timeout list"),
];

function parseBattleStartMessage(message: Message): { pokemonName: string; isShiny: boolean } | null {
  const embed = message.embeds[0];
  if (!embed) return null;
  const description = embed.description ?? "";
  if (!description.includes("appeared")) return null;
  const match = description.match(
    /A wild \*\*(?:★\s*)?(?:Lv\d+\s+)?(?:★\s*)?([A-Z][a-zA-Z'-]+(?:[\s-][A-Z][a-zA-Z'-]+)?)\*\*/
  );
  if (!match) return null;
  const pokemonName = match[1].trim();
  const isShiny = description.includes("★");
  return { pokemonName, isShiny };
}

function parseBattleEndUsername(message: Message): string | null {
  const embed = message.embeds[0];
  if (!embed) return null;
  const description = embed.description ?? "";
  const footer = embed.footer?.text ?? "";
  if (!description.includes("won the battle") && !description.includes("wild battle against")) return null;
  const footerMatch = footer.match(/^(.+?)(?:#\d+)?\s*\|/);
  return footerMatch ? footerMatch[1].trim() : null;
}

async function findMemberByUsername(guild: Guild, username: string) {
  try {
    const results = await guild.members.search({ query: username, limit: 5 });
    const exact = results.find(
      (m) =>
        m.user.username.toLowerCase() === username.toLowerCase() ||
        m.displayName.toLowerCase() === username.toLowerCase()
    );
    return exact ?? results.first() ?? null;
  } catch {
    return null;
  }
}

async function findTriggeringMember(message: Message) {
  try {
    if (message.interaction) {
      const userId = message.interaction.user.id;
      return await message.guild!.members.fetch(userId);
    }
    const channel = message.channel as TextChannel;
    const history = await channel.messages.fetch({ before: message.id, limit: 8 });
    const lastHuman = history.find((m) => !m.author.bot);
    if (!lastHuman) return null;
    return await message.guild!.members.fetch(lastHuman.author.id);
  } catch (err) {
    logger.error({ err }, "Error finding triggering member");
    return null;
  }
}

async function recordShinyTimeout(userId: string, userTag: string) {
  const existing = await db
    .select()
    .from(shinyTimeoutsTable)
    .where(eq(shinyTimeoutsTable.userId, userId))
    .limit(1);
  if (existing.length > 0) {
    await db
      .update(shinyTimeoutsTable)
      .set({ count: existing[0].count + 1, userTag, lastSeenAt: new Date() })
      .where(eq(shinyTimeoutsTable.userId, userId));
    return existing[0].count + 1;
  } else {
    await db.insert(shinyTimeoutsTable).values({ userId, userTag, count: 1 });
    return 1;
  }
}

async function isOnTimeoutList(pokemonName: string): Promise<boolean> {
  const result = await db
    .select()
    .from(timeoutPokemonTable)
    .where(ilike(timeoutPokemonTable.name, pokemonName))
    .limit(1);
  return result.length > 0;
}

async function sendLogEmbed(client, logChannelId, member, channelId, pokemonName, newCount, reason) {
  const logChannel = await client.channels.fetch(logChannelId).catch(() => null);
  if (!logChannel || !logChannel.isTextBased()) return;
  const embed = new EmbedBuilder()
    .setColor(reason === "shiny" ? 0xffd700 : 0xff4444)
    .setTitle(reason === "shiny" ? `✨ Shiny ${pokemonName} Encounter Logged` : `🚫 Listed Pokémon Encounter — ${pokemonName}`)
    .addFields(
      { name: "User", value: `<@${member.id}> (${member.user.tag})`, inline: true },
      { name: "Channel", value: `<#${channelId}>`, inline: true },
      { name: "Timeout Duration", value: "20 seconds", inline: true },
      { name: "Pokémon", value: reason === "shiny" ? `★ ${pokemonName}` : pokemonName, inline: true },
      ...(newCount !== null ? [{ name: "Total Shiny Timeouts", value: `${newCount}`, inline: true }] : []),
    )
    .setThumbnail(member.user.displayAvatarURL())
    .setTimestamp();
  await (logChannel as TextChannel).send({ embeds: [embed] });
}

// ... slash command handlers and bot startup (see full file)
export function startBot() { /* ... */ }
