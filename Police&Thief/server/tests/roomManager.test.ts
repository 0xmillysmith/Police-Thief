import assert from "node:assert/strict";
import test from "node:test";
import { RoomManager } from "../src/roomManager.js";

test("RoomManager handles room creation, join, role balance, and rematch", () => {
  const rm = new RoomManager();

  const created = rm.createRoom({
    playerId: "p1",
    socketId: "s1",
    playerName: "Kofi",
    walletAddress: null,
    mode: "arcade",
  });
  assert.equal(created.code.length, 6);
  assert.equal(created.players.length, 1);
  assert.equal(created.players[0].role, "police");

  const joined = rm.joinRoom({
    code: created.code,
    playerId: "p2",
    socketId: "s2",
    playerName: "Tunde",
    walletAddress: null,
  });
  assert.equal(joined.players.length, 2);
  assert.equal(joined.players[1].role, "thief");

  // Prevent taking rival's role
  assert.throws(() => rm.selectRole(created.code, "p2", "police"), /already taken/i);

  // Ready both players -> match becomes active
  rm.toggleReady(created.code, "p1");
  const active = rm.toggleReady(created.code, "p2");
  assert.equal(active.status, "active");
  assert.equal(active.round, 1);

  // Reject out-of-range lane
  assert.throws(
    () => rm.submitTurn({ code: created.code, playerId: "p1", moveLane: 5, aimLane: 0 }),
    /Invalid lane/i
  );

  // First submission waits without resolving
  const afterP1 = rm.submitTurn({ code: created.code, playerId: "p1", moveLane: 0, aimLane: 2 });
  assert.equal(afterP1.resolved, null);
  assert.equal(afterP1.snapshot.players[0].submittedRound, 1);

  // Duplicate submission in same round rejected
  assert.throws(
    () => rm.submitTurn({ code: created.code, playerId: "p1", moveLane: 1, aimLane: 1 }),
    /already submitted/i
  );

  // Second submission resolves round
  const afterP2 = rm.submitTurn({ code: created.code, playerId: "p2", moveLane: 2, aimLane: 1 });
  assert.ok(afterP2.resolved);
  assert.equal(afterP2.resolved.round, 1);

  // Rematch resets HP to 3
  const rematch = rm.requestRematch(created.code, "p1");
  assert.equal(rematch.status, "active");
  assert.equal(rematch.round, 1);
  assert.equal(rematch.players[0].hp, 3);
  assert.equal(rematch.players[1].hp, 3);
});

test("RoomManager handles disconnect and reconnection cleanly", () => {
  const rm = new RoomManager();
  const room = rm.createRoom({
    playerId: "p1",
    socketId: "s1",
    playerName: "Kofi",
    walletAddress: null,
    mode: "arcade",
  });

  const dc = rm.markDisconnected("s1");
  assert.ok(dc);
  assert.equal(dc.snapshot.players[0].connected, false);

  const reconnected = rm.joinRoom({
    code: room.code,
    playerId: "p1",
    socketId: "s1-new",
    playerName: "Kofi",
    walletAddress: "0x1234",
  });
  assert.equal(reconnected.players[0].connected, true);
  assert.equal(reconnected.players[0].walletAddress, "0x1234");
});

test("RoomManager plays a full match to elimination and records winner stats", () => {
  const rm = new RoomManager();
  const created = rm.createRoom({
    playerId: "p1",
    socketId: "s1",
    playerName: "Kofi",
    walletAddress: null,
    mode: "arcade",
  });
  rm.joinRoom({
    code: created.code,
    playerId: "p2",
    socketId: "s2",
    playerName: "Tunde",
    walletAddress: null,
  });
  rm.toggleReady(created.code, "p1");
  rm.toggleReady(created.code, "p2");

  // Play rounds until one side loses all 3 hearts (shield lane occurs randomly 1/3 of the time)
  let snapshot = rm.getRoom(created.code)!;
  let guard = 0;
  while (snapshot.status === "active" && guard < 20) {
    guard++;
    rm.submitTurn({ code: created.code, playerId: "p1", moveLane: 0, aimLane: 2 });
    const res = rm.submitTurn({ code: created.code, playerId: "p2", moveLane: 2, aimLane: 1 });
    assert.ok(res.resolved);
    snapshot = rm.getRoom(created.code)!;
  }

  assert.equal(snapshot.status, "finished");
  assert.equal(snapshot.winner, "police");
  assert.equal(snapshot.players[1].hp, 0);
  assert.equal(snapshot.stats.policeShotsHit, 3);
});
