# NAKSU TOP UP

A responsive Bangladesh gaming top-up store starter with game packages, UID checkout, order tracking, and an admin dashboard.

## Free deployment (Render)

1. Upload this project to a GitHub repository.
2. In Render, choose **New → Blueprint**, connect the repository, and let Render read `render.yaml`.
3. Render creates a free web service and assigns a free `*.onrender.com` address. If available, use `naksu-top-up.onrender.com`; otherwise choose another available service name.
4. Set `ADMIN_PASSWORD` and `SESSION_SECRET` to strong unique values in the Render environment settings before sharing the site.
5. Open `/admin` and sign in with username `admin` and the generated password shown in Render's environment settings.

Render free web services may sleep after inactivity. Their local filesystem is ephemeral, so this starter's JSON order store is for preview/testing only: orders can be lost on redeploy/restart. Before accepting real customer payments, connect a persistent database (for example Supabase/Postgres) and test backups.

## Run locally

Requires Node.js 20.6+. Copy `.env.example` to `.env`, set a strong `ADMIN_PASSWORD` and random `SESSION_SECRET`, then run `npm start`. Open `http://localhost:3000`; admin is at `/admin`.

## Payment and fulfillment limitations

The checkout records orders for manual verification; it does not collect money or claim payment succeeded. Live bKash/Nagad/Rocket payments require an authorized merchant account and official gateway API credentials, server-side initiation, verified callbacks/webhooks, and reconciliation. Never put gateway secrets in browser JavaScript.

Sample package prices must be replaced with confirmed supplier prices. Confirm the delivery method and permissions for each game before accepting paid orders.
