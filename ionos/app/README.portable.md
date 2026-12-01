# Gambit Grove IONOS source snapshot

Use Node.js 22.12 or newer on the Node.js 22 line, or Node.js 24 LTS. From this directory, run:

    npm ci
    npm run build:prod
    npm run preview

Vite writes the static frontend into dist/. The web host must serve index.html for application routes and route /api to PocketBase if using a same-origin backend. To use a separate backend, set VITE_POCKETBASE_URL before building. This is a public base URL. Keep credentials out of frontend environment variables.

The standalone build does not include a provisioned database or player records. An equivalent PocketBase instance needs the project's collection schema and compatible server-side hooks. Configure Auth0 callbacks for the new site before enabling sign-in. Guest gameplay can be tested independently.
