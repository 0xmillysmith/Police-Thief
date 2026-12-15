# POLICE & THIEF — Deployment & Zama Season 5 Submission Guide

## 1. Environment Variables
Copy `.env.example` to `.env` in the repository root:
```bash
cp .env.example .env
```
Populate:
- `DEPLOYER_PRIVATE_KEY`: Funded Ethereum Sepolia testnet wallet private key (never commit `.env`!)
- `SEPOLIA_RPC_URL`: Ethereum Sepolia JSON-RPC endpoint (defaults to `https://ethereum-sepolia-rpc.publicnode.com`)
- `PORT`: Multiplayer server port (default `3001`)
- `CLIENT_ORIGIN`: Allowed CORS origin(s) for Socket.IO (e.g. `http://localhost:5173` or your deployed Vercel/Cloudflare frontend URL)
- `VITE_SERVER_URL`: Deployed Socket.IO backend URL
- `VITE_CONTRACT_ADDRESS`: Deployed `PoliceAndThiefArena` contract address on Sepolia

---

## 2. Smart Contract Deployment (Ethereum Sepolia)
1. Compile & run local Zama FHEVM tests:
   ```bash
   npm --prefix contracts run compile
   npm --prefix contracts run test
   ```
2. Deploy `PoliceAndThiefArena.sol` to Sepolia:
   ```bash
   npm --prefix contracts run deploy:sepolia
   ```
3. Copy the logged `PoliceAndThiefArena deployed to: 0x...` address into `.env` (and your frontend host environment variables) as `VITE_CONTRACT_ADDRESS`.

---

## 3. Multiplayer Server Deployment (Node.js + Socket.IO)
Deploy `server/` to Render, Railway, Fly.io, or any Node.js host:
- Build command: `npm --prefix server install && npm --prefix server run build`
- Start command: `npm --prefix server run start`
- Health check: `GET /health` -> `{ ok: true }`

---

## 4. Frontend Deployment (React + Vite)
Deploy `client/` to Vercel, Netlify, or Cloudflare Pages:
- Build command: `npm install && npm run build` (root directory: `client/`)
- Output directory: `dist`
- Note: `vite.config.ts` sets `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: require-corp` for Zama Relayer SDK WASM threads. Ensure your static host includes matching response headers if needed (e.g. via `vercel.json` / `_headers`).

---

## 5. Zama Season 5 Submission Checklist
- [ ] `PoliceAndThiefArena.sol` deployed to Ethereum Sepolia
- [ ] Live playable frontend + Socket.IO multiplayer backend URL
- [ ] Public GitHub repository with `README.md`, `PROJECT_PLAN.md`, and `DEPLOYMENT.md`
- [ ] 3-minute real-person video pitch showing a live two-player round, encrypted moves, and Sepolia tx
- [ ] X post introducing **POLICE & THIEF** tagging Zama
