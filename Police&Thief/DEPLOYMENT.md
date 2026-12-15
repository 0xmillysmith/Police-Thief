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
Deploy `server/` as `police-and-thief-server` to Render, Railway, Fly.io, or another persistent Node.js host. Set the service root directory to `Police&Thief/server/`. The server keeps multiplayer rooms in memory and uses Socket.IO connections, so it must run as a long-lived Node process; do not deploy it as a Vercel serverless function.

- Build command: `npm run build`
- Start command: `npm run start`
- Health check: `GET /health` -> `{ ok: true }`
- Set `CLIENT_ORIGIN` to the deployed frontend origin (for example, `https://your-project.vercel.app`). For multiple allowed origins, separate them with commas.

---

## 4. Frontend Deployment (React + Vite)
Deploy the Vite frontend to Vercel as `police-and-thief-client`:
- Set the Vercel project root directory to `Police&Thief/client/`.
- Build command: `npm run build`
- Output directory: `dist`
- Set `VITE_SERVER_URL` to the public URL of the persistent multiplayer server (for example, `https://your-server.example.com`), and set `VITE_CONTRACT_ADDRESS` to the deployed contract address.
- `client/vercel.json` applies the COOP/COEP headers required by Zama Relayer SDK WASM threads and rewrites frontend paths to `index.html`.
- Vercel serves only the public frontend. There is no Vercel service binding or internal-only service: the browser connects directly to the separately hosted Socket.IO server at `VITE_SERVER_URL`.
- `contracts/` is a Hardhat project for compiling/testing/deploying the smart contract; it is not a Vercel application service.

---

## 5. Zama Season 5 Submission Checklist
- [ ] `PoliceAndThiefArena.sol` deployed to Ethereum Sepolia
- [ ] Live playable frontend + Socket.IO multiplayer backend URL
- [ ] Public GitHub repository with `README.md`, `PROJECT_PLAN.md`, and `DEPLOYMENT.md`
- [ ] 3-minute real-person video pitch showing a live two-player round, encrypted moves, and Sepolia tx
- [ ] X post introducing **POLICE & THIEF** tagging Zama
