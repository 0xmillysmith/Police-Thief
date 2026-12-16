# POLICE & THIEF — African-Inspired Confidential Multiplayer Arcade Game

Built for **Zama Developer Program Mainnet Season 5: Confidential Gaming** (Ethereum Sepolia + Zama FHEVM).

## Disclaimer
**This project is not audited, endorsed or operated by Zama. Use at your own risk.**

## Overview
**POLICE & THIEF** is a fast, stylized two-player tactical arcade shooter set on a sunlit African urban neighbourhood road. Inspired by the punchy round structure of GamePigeon Paintball—and redesigned from the ground up with original African urban architecture, characters, and **Zama FHEVM encrypted combat**—both players secretly choose a cover barricade (Left, Center, or Right) and an enemy target lane simultaneously.

On a transparent blockchain, submitting your move exposes where you are hiding. With **Zama FHEVM**, cover positions (`euint8`) and target selections (`euint8`) are encrypted client-side before submission, compared homomorphically onchain (`FHE.eq`), and **never revealed on misses**—while an onchain `FHE.randEuint8()` mystery cover shield adds verifiable, unpredictable tactical depth.

## Project Structure
- [`contracts/`](contracts/) — Solidity smart contracts (`PoliceAndThiefArena.sol`), Hardhat FHEVM tests, and Sepolia deployment script
- [`server/`](server/) — Node.js + Express + Socket.IO authoritative multiplayer room & turn relay server
- [`client/`](client/) — React + TypeScript + Vite + Tailwind CSS UI, custom 2.5D HTML5 Canvas arcade renderer, Web Audio Afrobeat/SFX synth, and `@zama-fhe/relayer-sdk` wallet integration
- [`PROJECT_PLAN.md`](PROJECT_PLAN.md) — Detailed technical architecture, confidentiality design, risk analysis, and 6-phase roadmap

## Quick Start
1. Copy `.env.example` to `.env` and fill in optional Sepolia deployment keys.
2. Install dependencies:
   ```bash
   npm --prefix contracts install
   npm --prefix server install
   npm --prefix client install
   ```
3. Run smart contract tests (Zama FHEVM local mock):
   ```bash
   npm run test:contracts
   ```
4. Start the multiplayer backend & frontend:
   ```bash
   npm run dev:server
   npm run dev:client
   ```
