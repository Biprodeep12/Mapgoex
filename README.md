# MapGeox

Live bus tracking, directions and ticketing on one map (Next.js, MapLibre, MongoDB, Socket.IO).

## Run it

```bash
npm install
npm run dev
```

## Environment (`.env.local`)

| Name | Needed | What it is for |
| --- | --- | --- |
| `MONGODB_URI` | yes | Routes, tickets and reviews |
| `NEXT_PUBLIC_FIREBASE_*` | yes | Sign-in (Firebase Authentication) |
| `OPENROUTER_API_KEY` | for the assistant | Geox answers |
| `ORS_API_KEY` | optional | openrouteservice directions; without it the public OSRM servers are used |
| `NEXT_PUBLIC_SOCKET_URL` | optional | Live bus server (defaults to the hosted one) |
| `OPENROUTER_MODELS` | optional | Comma-separated model list for the assistant |

The live bus server lives in the separate `MagGeoxServer` repository.
