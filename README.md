# Team Poke-Zone Discord Bot

Monitors Myuu Pokémon bot encounters and times out users for 20 seconds when they find shinies or encounter a Pokémon on the custom list.

## Setup on Render

1. Create a new **Web Service** on Render
2. Connect your GitHub repo (or upload this folder)
3. Set the following:
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `npm run start`
4. Add these **Environment Variables** in Render:
   - `DISCORD_BOT_TOKEN` — your bot token from Discord Developer Portal
   - `DATABASE_URL` — your PostgreSQL connection string
   - `DISCORD_LOG_CHANNEL_ID` — channel ID for bot logs (optional)
   - `NODE_ENV` — set to `production`

## Database Setup

After first deploy, run the DB migration once:
```
npx drizzle-kit push --config ./drizzle.config.ts
```
Or connect to Render shell and run: `npm run db:push`

## Slash Commands

- `/shiny-leaderboard` — shows top users by shiny timeout count
- `/timeout-add <pokemon>` — adds a Pokémon to the timeout list (mods only)
- `/timeout-remove <pokemon>` — removes a Pokémon from the list (mods only)
- `/timeout-list` — shows all Pokémon on the timeout list

## Required Discord Bot Permissions & Intents

In the Discord Developer Portal, enable:
- **Privileged Intents:** Server Members Intent, Message Content Intent
- **Bot Permissions:** Moderate Members, Send Messages, Read Message History, View Channels
