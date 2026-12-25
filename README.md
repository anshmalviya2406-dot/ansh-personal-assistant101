# Ansh Personal Assistant

A minimal, single-user workspace with two views. LLM provides conversational answers, report drafts and schedule proposals. Dashboard shows activity, counts and saved reports. The side column manages connectors and scheduled reports.

## Run locally

Use Node.js 24. Copy .env.example to .env and run npm start. Open http://localhost:3000. Without credentials, local search and the interface work, while persistent reports and schedules need Redis.

## Netlify deployment

1. In Netlify, add a project from the GitHub repository and select the main branch. The included netlify.toml sets the publish directory to public, the functions directory to netlify/functions, and Node.js 24. No build command is needed.
2. In the project’s environment variables, add COMPOSIO_API_KEY, COMPOSIO_USER_ID, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN and CRON_SECRET. Add AI_GATEWAY_API_KEY or OPENAI_API_KEY for model responses. Optional Composio auth configuration IDs and direct integrations are listed in .env.example.
3. Set JARVIS_ORIGIN to the exact published HTTPS site address. This is the callback address used after connecting an app.
4. The app has no built-in login. Establish and verify private access before connecting real accounts. JARVIS_PRIVATE_DEPLOYMENT=true acknowledges that requirement and does not itself make the site private.
5. Publish a new deploy after setting the variables. Open Connectors → Manage to link accounts, then Dashboard → Refresh data.

The published site runs scheduled-tick every five minutes. It starts a background function for syncing and due reports, allowing longer work than the 30-second scheduled-function limit. The schedule is in netlify.toml. Frequent runs consume Netlify credits and provider usage. Deploy Previews do not run schedules automatically. Check the Functions page and logs after publishing.

Netlify reference: https://docs.netlify.com/build/functions/scheduled-functions/

## Vercel deployment

1. Import this folder into Vercel using the Other framework preset and Node.js 24.
2. Set COMPOSIO_API_KEY and COMPOSIO_USER_ID. Create auth configurations in Composio for Gmail, LinkedIn and Instagram, and set COMPOSIO_AUTH_GMAIL, COMPOSIO_AUTH_LINKEDIN and COMPOSIO_AUTH_INSTAGRAM. Other catalog connections can use Composio-managed auth when available.
3. Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for persistent reports, snapshots and schedules.
4. Set JARVIS_ORIGIN to the exact HTTPS deployment origin. Enable private access through the hosting provider, then set JARVIS_PRIVATE_DEPLOYMENT=true. The application has no built-in login and contains personal data.
5. Set CRON_SECRET for scheduled runs. The included cron runs every five minutes. This requires a Vercel plan supporting that frequency. Change vercel.json to a daily schedule if needed, with corresponding delays.
6. Set AI_GATEWAY_API_KEY for Vercel AI Gateway and optionally AI_GATEWAY_MODEL. Alternatively set OPENAI_API_KEY and OPENAI_MODEL. Model usage can incur charges and sends selected record excerpts to the configured provider. Without a model, the chat uses local search and basic schedule suggestions.
7. Deploy, open Connectors → Manage, connect accounts, then refresh the Dashboard. Provider consent is completed by you. Do not share credentials in chat.

## Connector coverage

Gmail supports multiple accounts. LinkedIn provides profile snapshots and the existing post-lookup endpoint. Instagram requires a Business or Creator account and provider-approved permissions. The catalog also supports snapshot sync for Google Calendar, Slack, Notion and HubSpot. Other catalog entries can be linked when Composio supports their authentication, but do not yet sync activity into the assistant.

Optional direct Telegram bot, Kite holdings and Mudrex wallet settings remain available in .env.example. Other sources retain import endpoints from the earlier prototype.

Use Connectors → Manage → Import activity to add exported JSON records for WhatsApp, NoiseFit, Apple Fitness, SBI Securities and the other listed sources. Imports are manual and do not provide live account access. Multiple Gmail accounts can be linked separately.

## Scheduled reports

Create a task in the side column or review a proposal from the chat. Choose a first run and a one-time, daily or weekly interval. The scheduler refreshes sources and saves the resulting report in Dashboard. Runs occur on the next cron tick. Tasks can be paused or resumed. Reports are stored in the workspace. Messaging, publishing and trading are not executed.

## Notes

Vercel business use may require a paid plan. Composio, Redis and model usage may also incur costs. Voice supports push to talk, continuous listening and the “Hey Ansh” phrase in compatible browsers. Spoken replies are optional. Listening requires microphone permission and an open browser tab. Live provider authorization and deployment require your accounts.

Run npm test for offline adapter tests. The tests use mocked provider responses.

