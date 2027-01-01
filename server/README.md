# Life OS Server

Express and MongoDB API for Life OS. Live at https://lifeosserver.vercel.app

This code is developed in the `server/` folder of [Life-OS](https://github.com/sabb1rhossen/Life-OS) and copied to [lifeosserver](https://github.com/sabb1rhossen/lifeosserver). Make changes in Life-OS, not in the copy.

## Run it

```bash
npm install
cp .env.example .env   # then fill in the values
npm run dev            # http://localhost:5050
```

On Vercel, set `MONGODB_URI`, `JWT_SECRET`, `GOOGLE_CLIENT_ID` and `CLIENT_ORIGIN`.
