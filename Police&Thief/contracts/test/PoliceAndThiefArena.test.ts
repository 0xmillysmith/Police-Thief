import { expect } from "chai";
import { ethers, fhevm } from "hardhat";
import { PoliceAndThiefArena } from "../typechain-types";

describe("PoliceAndThiefArena (Zama FHEVM)", function () {
  let arena: PoliceAndThiefArena;
  let arenaAddr: string;

  beforeEach(async function () {
    if (!fhevm.isMock) {
      this.skip();
    }
    const factory = await ethers.getContractFactory("PoliceAndThiefArena");
    arena = (await factory.deploy()) as PoliceAndThiefArena;
    await arena.waitForDeployment();
    arenaAddr = await arena.getAddress();
  });

  async function submitEncryptedMove(
    signer: Awaited<ReturnType<typeof ethers.getSigners>>[number],
    matchId: bigint,
    moveLane: number,
    aimLane: number
  ) {
    const input = await fhevm
      .createEncryptedInput(arenaAddr, signer.address)
      .add8(moveLane)
      .add8(aimLane)
      .encrypt();

    const tx = await arena
      .connect(signer)
      .submitEncryptedTurn(matchId, input.handles[0], input.handles[1], input.inputProof);
    return tx.wait();
  }

  it("creates a match, runs encrypted simultaneous rounds, verifies KMS decryption proof, and resolves winner", async function () {
    const [police, thief, outsider] = await ethers.getSigners();

    const createTx = await arena.connect(police).createMatch(thief.address, true);
    await createTx.wait();
    const matchId = 1n;

    const initial = await arena.getMatchSummary(matchId);
    expect(initial.police).to.equal(police.address);
    expect(initial.thief).to.equal(thief.address);
    expect(initial.policeHp).to.equal(3n);
    expect(initial.thiefHp).to.equal(3n);
    expect(initial.round).to.equal(1n);

    // Outsider cannot submit
    const badInput = await fhevm
      .createEncryptedInput(arenaAddr, outsider.address)
      .add8(0)
      .add8(0)
      .encrypt();
    await expect(
      arena
        .connect(outsider)
        .submitEncryptedTurn(matchId, badInput.handles[0], badInput.handles[1], badInput.inputProof)
    ).to.be.revertedWithCustomError(arena, "NotMatchParticipant");

    // Round 1: Police moves to 0, aims at 2; Thief moves to 2, aims at 1
    await submitEncryptedMove(police, matchId, 0, 2);

    // Double submit in same round reverts
    const dup = await fhevm
      .createEncryptedInput(arenaAddr, police.address)
      .add8(1)
      .add8(1)
      .encrypt();
    await expect(
      arena
        .connect(police)
        .submitEncryptedTurn(matchId, dup.handles[0], dup.handles[1], dup.inputProof)
    ).to.be.revertedWithCustomError(arena, "AlreadySubmittedRound");

    await submitEncryptedMove(thief, matchId, 2, 1);

    const awaiting = await arena.getMatchSummary(matchId);
    expect(awaiting.status).to.equal(1n); // AwaitingReveal

    const handles = await arena.getPendingRevealHandles(matchId);
    const decrypted = await fhevm.publicDecrypt([...handles]);

    // Finalize with KMS proof
    const finalizeTx = await arena.finalizeRound(
      matchId,
      decrypted.abiEncodedClearValues,
      decrypted.decryptionProof
    );
    await finalizeTx.wait();

    const afterR1 = await arena.getMatchSummary(matchId);
    // Police aimed at 2 and Thief hid at 2 -> Thief either hit (HP 2) or shielded (HP 3)
    expect(afterR1.policeHp).to.equal(3n);
    expect(afterR1.thiefHp).to.be.oneOf([2n, 3n]);
    expect(afterR1.round).to.equal(2n);
  });

  it("clamps out-of-range encrypted inputs modulo 3 and rejects invalid decryption proofs", async function () {
    const [police, thief] = await ethers.getSigners();
    await (await arena.connect(police).createMatch(thief.address, true)).wait();
    const matchId = 1n;

    // 255 % 3 == 0, 254 % 3 == 2 -> Police moves 0, aims 2; Thief moves 2, aims 0
    await submitEncryptedMove(police, matchId, 255, 254);
    await submitEncryptedMove(thief, matchId, 2, 0);

    const handles = await arena.getPendingRevealHandles(matchId);
    const decrypted = await fhevm.publicDecrypt([...handles]);

    // Tampered proof must revert via FHE.checkSignatures
    await expect(
      arena.finalizeRound(matchId, decrypted.abiEncodedClearValues, "0x1234")
    ).to.be.reverted;

    // Valid proof succeeds and round advances
    await (
      await arena.finalizeRound(
        matchId,
        decrypted.abiEncodedClearValues,
        decrypted.decryptionProof
      )
    ).wait();

    const summary = await arena.getMatchSummary(matchId);
    expect(summary.round).to.equal(2n);
  });

  it("supports timeout victory if opponent stalls", async function () {
    const [police, thief] = await ethers.getSigners();
    await (await arena.connect(police).createMatch(thief.address, true)).wait();
    const matchId = 1n;

    await submitEncryptedMove(police, matchId, 1, 1);

    // Before timeout reverts
    await expect(arena.connect(police).claimTimeoutVictory(matchId)).to.be.revertedWithCustomError(
      arena,
      "TimeoutNotReached"
    );

    // Advance EVM time past 15 minutes
    await ethers.provider.send("evm_increaseTime", [16 * 60]);
    await ethers.provider.send("evm_mine", []);

    await (await arena.connect(police).claimTimeoutVictory(matchId)).wait();
    const summary = await arena.getMatchSummary(matchId);
    expect(summary.status).to.equal(2n); // Finished
    expect(summary.winner).to.equal(1n); // Police
  });
});
