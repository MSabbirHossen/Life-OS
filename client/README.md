# Life OS Client

React and Vite web app for Life OS, with Android and iOS projects. Live at https://lifeosclient.vercel.app

This code is developed in the `client/` folder of [Life-OS](https://github.com/MSabbirHossen/Life-OS) and copied to [lifeosclient](https://github.com/MSabbirHossen/lifeosclient). Make changes in Life-OS, not in the copy.

## Run it

```bash
npm install
cp .env.example .env   # then fill in the values
npm run dev            # http://localhost:3000, expects the API on port 5050
```

On Vercel, set `VITE_API_URL` and `VITE_GOOGLE_CLIENT_ID`. `npm test` needs the full Life-OS repo, because two tests read files from `server/`.
