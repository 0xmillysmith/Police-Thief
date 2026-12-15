# POLICE & THIEF — Architecture, Confidential Game Design & Roadmap

> **Zama Developer Program Mainnet Season 5: Confidential Gaming**  
> An African-inspired, stylized 3D-arcade two-player tactical shooter powered by **Zama FHEVM** on Ethereum Sepolia.

---

## 1. Reference Analysis & Game Vision

### What We Observed in the Reference Gameplay Videos
From the supplied GamePigeon Paintball recordings (`ref video/`):
1. **Top HUD**: Two player avatars on left and right, each with **3 heart indicators** and active turn/status indicators.
2. **Three-Lane Tactical Arena**: Players face off across 3 cover positions (Left, Center, Right).
3. **Move + Aim Loop**: Players switch between the 3 cover spots (directional indicators) and select one of 3 enemy target crosshairs, then press **Fire!**.
4. **First-Person Shot Zoom & Impact**: Pressing Fire zooms the camera over the player's own cover toward the opponent's cover; on hit, a vivid impact splat fills the target/screen and deducts 1 heart before returning to the tactical view.
5. **Status Feedback**: Clear round transitions (`SENT`, `WAITING FOR OPPONENT`, hit/miss feedback).

### Adaptation to **POLICE & THIEF**
- **Setting**: Sunlit **African Urban Neighbourhood Road** (warm asphalt & red-ochre dusty road shoulder, painted concrete roadblocks, sandbag clusters, striped wooden traffic barriers, compound perimeter walls with metal security gates, multi-story tropical modernist residential flats, utility poles with overhead lines, roadside drainage curb, and streetlamps).
  - *Strict Environment Rules*: No tire stacks, no market stalls, no generic military camp props.
- **Characters**:
  - **POLICE** (Officer Kofi): Crisp navy-blue African urban police uniform, peaked officer cap with brass badge, tactical belt, distinct warm stylized character proportions, paint-tagger marker carbine.
  - **THIEF** (Sly Tunde): Expressive streetwear (burnt-orange & charcoal bomber jacket, patterned bandana/beanie, utility crossbody pouch, sneakers), compact paint-blaster.
  - Both roles are **strictly balanced** (equal 3 HP, identical 3-lane cover geometry, identical cooldown/ammo rules).

---

## 2. Final Technical Stack

| Layer | Technology | Rationale |
|---|---|---|
| **Frontend & UI** | React 18 + TypeScript + Vite + Tailwind CSS | Fast iteration, clean state separation, responsive desktop & mobile controls |
| **Game Renderer** | HTML5 Canvas 2D Engine (custom 2.5D perspective + camera zoom, sprite/rig animation, particles, shockwaves) | Zero bundle bloat, 60 FPS, supports smooth GamePigeon-style 3rd-person → 1st-person barrel zoom without heavy WebGL asset failures |
| **Art & Assets** | AI-generated stylized artwork (`image-generator`) + custom layered SVG/Canvas props | Cohesive African urban road backdrop, bespoke Police & Thief sprites/portraits, custom logo & barricades |
| **Audio** | Custom Web Audio API Procedural Synth & Percussion Engine | Zero licensing issues, responsive Afrobeat-inspired arcade groove, SFX (shot, concrete ricochet, paint splat, footsteps, victory/defeat fanfare) with mute/volume controls |
| **Multiplayer Backend** | Node.js + Express + Socket.IO (TypeScript) | Real-time room codes, role assignment, state sync, timer/cooldown enforcement, disconnect/reconnection recovery, FHE tx coordination |
| **Smart Contracts** | Solidity (`^0.8.24`) + Hardhat + `@fhevm/solidity` + `@fhevm/hardhat-plugin` | Native Zama FHEVM mock testing locally & seamless deployment to Ethereum Sepolia |
| **Wallet & FHE Client** | `ethers` v6 + `@zama-fhe/relayer-sdk` (with local/mock fallback adapter for offline dev) | Browser-side FHE ciphertext encryption (`createEncryptedInput`) + KMS public decryption (`publicDecrypt`) |

---

## 3. How Simultaneous Confidential Attacks Work (Zama FHEVM Architecture)

### Why Transparent Blockchains Fail Here
In a simultaneous-turn tactical shooter, if Player 1 submits `move = 2, aim = 0` to a public contract (or unencrypted WebSocket), Player 2 can inspect the transaction/mempool/storage and guarantee a dodge + guaranteed hit. Even traditional commit-reveal leaks a player's hiding position whenever they reveal—letting opponents map movement habits even on missed shots.

### Our FHEVM Solution (`PoliceAndThiefArena.sol`)
Each match tracks **encrypted** onchain state per player (`Police` & `Thief`):
- `euint8 policePos`, `euint8 thiefPos` — current cover lane (`0 = Left`, `1 = Center`, `2 = Right`), **never revealed on misses**
- `euint8 policeHp`, `euint8 thiefHp` — starts at `3` (encrypted or synchronized via verified round resolution)
- `euint8 policeAim`, `euint8 thiefAim` — encrypted target lane for the current round
- `euint8 bonusLane` — **encrypted random lane** generated onchain via `FHE.randEuint8()` (power-up/ricochet shield lane)

#### Round Execution Pipeline
1. **Encrypted Commit (Both Players Independently)**:
   - Client encrypts `(moveLane, aimLane)` locally using `@zama-fhe/relayer-sdk` (`createEncryptedInput(contractAddr, playerAddr)`), producing two `externalEuint8` handles and an `inputProof`.
   - Player sends `submitTurn(matchId, encMove, encAim, inputProof)`.
   - Contract validates via `FHE.fromExternal(...)`, clamps lanes safely into `[0, 2]` homomorphically (`FHE.rem` / `FHE.select` bounds check so malicious clients cannot send out-of-range lanes like `99` to become unhittable!), and stores the encrypted move & aim.
2. **Homomorphic Round Resolution (Triggered Automatically on 2nd Submission)**:
   - Contract computes **everything under FHE**:
     - `ebool policeHitThief = FHE.eq(policeAim, thiefMove);`
     - `ebool thiefHitPolice = FHE.eq(thiefAim, policeMove);`
     - Optional **Concrete Cover Ricochet / Armor Bonus**: if a player landed on the secret `bonusLane` (`FHE.randEuint8()` mod 3, shifted each round), incoming damage can be absorbed once or deal a double-tag if matching! (Specifically: `ebool thiefShielded = FHE.eq(thiefMove, bonusLane)` when shield active -> reduces hit to `0` or reveals shield break!)
     - Updates encrypted HP:
       - `thiefHp = FHE.sub(thiefHp, FHE.select(policeHitThief, FHE.asEuint8(1), FHE.asEuint8(0)));`
       - `policeHp = FHE.sub(policeHp, FHE.select(thiefHitPolice, FHE.asEuint8(1), FHE.asEuint8(0)));`
   - Contract updates `policePos = policeMove` and `thiefPos = thiefMove` **without decrypting them**.
   - **Minimal Authorized Revelation**: Contract calls `FHE.makePubliclyDecryptable(...)` ONLY on:
     - `policeHitThief` (`ebool`)
     - `thiefHitPolice` (`ebool`)
     - `policeHp` (`euint8`) and `thiefHp` (`euint8`)
     - **Notice**: `policePos` and `thiefPos` are **NEVER** marked publicly decryptable! If you missed your shot, you still have zero onchain knowledge of which barricade your opponent hid behind.
3. **Verifiable Public Decryption & Finalization**:
   - Either player (or backend relay helper) fetches the public decryption + KMS signature proof from the Zama Relayer (`fhevmInstance.publicDecrypt([...])`) and calls `finalizeRound(matchId, abiEncodedClearValues, decryptionProof)`.
   - Contract calls `FHE.checkSignatures(cts, abiEncodedClearValues, decryptionProof)` to verify authenticity onchain, updates match round state, emits `RoundResolved(matchId, round, policeHit, thiefHit, policeHp, thiefHp, winner)`, and advances to the next round (or concludes the match!).

### Security & Fairness Properties
- **Input Range Safety**: Homomorphic clamping/validation prevents `pos = 255` exploits.
- **No Early Leakage**: Neither player can decrypt `encMove` or `encAim` before both commit.
- **Zero-Leak Misses**: Cover positions remain permanently encrypted onchain across turns.
- **Verifiable Onchain Randomness**: Initial cover positions and round mystery cover shield/bonus lane use `FHE.randEuint8()` (with power-of-2 modulo or `FHE.rem` / bitmasking into `{0, 1, 2}`), impossible to predict or manipulate offchain.
- **Replay & Auth Protection**: Match IDs, round nonces, `msg.sender == police || thief`, and `submittedRound[player] == currentRound` checks prevent double-submissions or cross-match replays.

---

## 4. Technical Limitations & Integration Risks

1. **Sepolia FHE Coprocessor / Relayer Latency**:
   - Real Sepolia transactions + KMS public decryption take ~4–15 seconds per round.
   - *Mitigation*: Dual-layer UX! Show a smooth "Encrypting Tactical Move → Submitting Onchain → KMS Resolving" cinematic sequence in the UI, PLUS support an **Instant Arcade Mode** (server-validated real-time PvP using commit-hash/FHE simulation for immediate playtesting) alongside **Sepolia FHEVM Confidential Mode** (real onchain encrypted rounds) so gameplay feels crisp while FHEVM works end-to-end.
2. **Browser Compatibility for `@zama-fhe/relayer-sdk` (WASM / Threads)**:
   - Vite dev/prod builds need proper WASM handling (`vite.config.ts` `optimizeDeps.exclude` / headers if SharedArrayBuffer is used, or CDN/standard wasm init). We will verify this directly during Phase 5.
3. **Player Disconnect / Stalling on Sepolia**:
   - If one player quits mid-match after the other committed, the match could stall.
   - *Mitigation*: Enforce a round timeout (`roundDeadline` block timestamp) in both Socket.IO and Solidity (`claimTimeoutVictory(matchId)`).
4. **Submission Deadline**:
   - Zama Season 5 closes **December 14, 2026 (23:59 AOE)**. We must prioritize a rock-solid, end-to-end playable, tested, and deployable build in all 6 phases without feature bloat.

---

## 5. Development Roadmap

- **Phase 1 — Project Foundation**: Workspace structure (`contracts/`, `server/`, `client/`), `PROJECT_PLAN.md`, `.env.example`, Hardhat + Vite + Socket.IO dependencies verified & installed.
- **Phase 2 — Visual Foundation**: Generate original African-inspired artwork (logo, urban road arena, concrete/sandbag/wood barricades, Police & Thief sprites & portraits), build CSS/UI screens (Landing, How to Play, Lobby, Character Select, Arena HUD, Results).
- **Phase 3 — Playable Arcade Engine**: Build 2.5D Canvas engine with 3 cover lanes, mouse/keyboard/touch movement & aiming, 1st-person zoom shot, cover collision/ricochet, paint/tag splat impacts, ammo/cooldowns, hearts, procedural Web Audio Afrobeat synth & SFX.
- **Phase 4 — Real-Time Multiplayer Backend**: Node.js + Socket.IO room codes (`AB12CD`), role assignment (Police/Thief), server-authoritative validation, simultaneous action lock, disconnect/reconnection recovery, round replay sync.
- **Phase 5 — Zama FHEVM Integration**: Write `PoliceAndThiefArena.sol` (`ZamaEthereumConfig`, `FHE.fromExternal`, `FHE.randEuint8`, `FHE.makePubliclyDecryptable`, `FHE.checkSignatures`), write comprehensive Hardhat FHEVM tests, integrate `@zama-fhe/relayer-sdk` + MetaMask wallet flow into frontend.
- **Phase 6 — End-to-End Testing, Polish & Sepolia Deployment**: Ran full test suites (3/3 Zama FHEVM Hardhat mock contract tests, 3/3 Socket.IO RoomManager tests), verified TypeScript/Vite production build, started local multiplayer & Vite dev servers, and documented Sepolia deployment in `DEPLOYMENT.md`.

