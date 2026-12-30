# Kerala Hangout: setup for beginners

## Folder layout (keep it exactly)
    package.json
    server.js
    public/index.html  style.css  world.js  game.js

## 1. Run on your computer
1. Install Node.js (LTS version) from https://nodejs.org
2. Unzip, open a terminal inside the `kerala` folder.
3. Type `npm install`, then `npm start`.
4. Open http://localhost:3000 in two tabs to see two players.

## 2. Google login (optional; guest play works without it)
1. Go to https://console.firebase.google.com and create a project.
2. Authentication > Get started > Sign-in method > Google > Enable.
3. Project settings > Your apps > Web (</>) > register, and copy the config values.
4. Paste them into the top of `public/game.js`.
5. After step 3 below, add your `something.onrender.com` address in Authentication > Settings > Authorized domains.

## 3. Put it online with Render
1. Create a GitHub account and a new repository.
2. "Add file > Upload files": drag everything inside `kerala`, including the `public` folder.
3. On https://render.com choose New > Web Service and pick the repository.
4. Build command `npm install`, start command `npm start`, then Create.

Notes: the free Render plan sleeps when idle, so the first visit is slow.
Netlify cannot run this Socket.io server, and Glitch no longer hosts projects.
The microphone needs https (Render) or localhost. On iPhone, voice may not get quieter with distance.
