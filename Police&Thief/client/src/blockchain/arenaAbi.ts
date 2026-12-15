export const POLICE_AND_THIEF_ARENA_ABI = [
  "function createMatch(address opponent, bool hostIsPolice) external returns (uint256 matchId)",
  "function submitEncryptedTurn(uint256 matchId, bytes32 encMove, bytes32 encAim, bytes calldata inputProof) external",
  "function finalizeRound(uint256 matchId, bytes calldata abiEncodedCleartexts, bytes calldata decryptionProof) external",
  "function claimTimeoutVictory(uint256 matchId) external",
  "function getMatchSummary(uint256 matchId) external view returns (address police, address thief, uint8 policeHp, uint8 thiefHp, uint8 round, uint8 policeSubmittedRound, uint8 thiefSubmittedRound, uint256 roundDeadline, uint8 status, uint8 winner)",
  "function getPendingRevealHandles(uint256 matchId) external view returns (bytes32[6] memory handles)",
  "event MatchCreated(uint256 indexed matchId, address indexed police, address indexed thief)",
  "event TurnSubmitted(uint256 indexed matchId, uint8 indexed round, address indexed player)",
  "event RoundReadyForReveal(uint256 indexed matchId, uint8 indexed round, bytes32[6] handles)",
  "event RoundResolved(uint256 indexed matchId, uint8 indexed round, bool policeHit, bool thiefHit, bool policeShielded, bool thiefShielded, uint8 policeAim, uint8 thiefAim, uint8 policeHp, uint8 thiefHp, uint8 winner)",
] as const;
