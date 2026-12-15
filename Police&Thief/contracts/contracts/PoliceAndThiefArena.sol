// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaEthereumConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/**
 * @title PoliceAndThiefArena
 * @notice Confidential 2-player tactical cover shooter built on Zama FHEVM.
 *         Both players submit encrypted cover positions and aim targets (euint8).
 *         Hits and randomized onchain barricade shields (FHE.randEuint8) are
 *         computed homomorphically without ever revealing missed cover positions.
 */
contract PoliceAndThiefArena is ZamaEthereumConfig {
    uint8 public constant MAX_HP = 3;
    uint8 public constant NUM_LANES = 3;
    uint256 public constant ROUND_TIMEOUT = 15 minutes;

    enum MatchStatus {
        Active,
        AwaitingReveal,
        Finished
    }

    enum Winner {
        None,
        Police,
        Thief,
        Draw
    }

    struct PendingReveal {
        ebool policeHit;
        ebool thiefHit;
        ebool policeShielded;
        ebool thiefShielded;
        euint8 policeAim;
        euint8 thiefAim;
    }

    struct Match {
        address police;
        address thief;
        uint8 policeHp;
        uint8 thiefHp;
        uint8 round;
        uint8 policeSubmittedRound;
        uint8 thiefSubmittedRound;
        uint256 roundDeadline;
        MatchStatus status;
        Winner winner;
        euint8 policeMove;
        euint8 policeAim;
        euint8 thiefMove;
        euint8 thiefAim;
        PendingReveal pendingReveal;
    }

    uint256 public nextMatchId = 1;
    mapping(uint256 => Match) private matches;

    event MatchCreated(uint256 indexed matchId, address indexed police, address indexed thief);
    event TurnSubmitted(uint256 indexed matchId, uint8 indexed round, address indexed player);
    event RoundReadyForReveal(uint256 indexed matchId, uint8 indexed round, bytes32[6] handles);
    event RoundResolved(
        uint256 indexed matchId,
        uint8 indexed round,
        bool policeHit,
        bool thiefHit,
        bool policeShielded,
        bool thiefShielded,
        uint8 policeAim,
        uint8 thiefAim,
        uint8 policeHp,
        uint8 thiefHp,
        Winner winner
    );
    event MatchFinishedByTimeout(uint256 indexed matchId, Winner winner);

    error InvalidOpponent();
    error NotMatchParticipant();
    error MatchNotActive();
    error MatchNotAwaitingReveal();
    error AlreadySubmittedRound();
    error TimeoutNotReached();

    /**
     * @notice Create a new confidential Police & Thief match.
     * @param opponent Address of the opposing player.
     * @param hostIsPolice True if msg.sender plays as Police; false if Thief.
     */
    function createMatch(address opponent, bool hostIsPolice) external returns (uint256 matchId) {
        if (opponent == address(0) || opponent == msg.sender) {
            revert InvalidOpponent();
        }

        matchId = nextMatchId++;
        Match storage m = matches[matchId];
        m.police = hostIsPolice ? msg.sender : opponent;
        m.thief = hostIsPolice ? opponent : msg.sender;
        m.policeHp = MAX_HP;
        m.thiefHp = MAX_HP;
        m.round = 1;
        m.roundDeadline = block.timestamp + ROUND_TIMEOUT;
        m.status = MatchStatus.Active;
        m.winner = Winner.None;

        emit MatchCreated(matchId, m.police, m.thief);
    }

    /**
     * @notice Submit encrypted cover lane (0..2) and aim target (0..2) for the current round.
     * @dev Out-of-range values are homomorphically clamped into [0, 2] via modulo 3 so
     *      malicious clients cannot pick unreachable cover lanes.
     */
    function submitEncryptedTurn(
        uint256 matchId,
        externalEuint8 encMove,
        externalEuint8 encAim,
        bytes calldata inputProof
    ) external {
        Match storage m = matches[matchId];
        if (m.status != MatchStatus.Active) revert MatchNotActive();
        if (msg.sender != m.police && msg.sender != m.thief) revert NotMatchParticipant();

        euint8 moveLane = FHE.rem(FHE.fromExternal(encMove, inputProof), NUM_LANES);
        euint8 aimLane = FHE.rem(FHE.fromExternal(encAim, inputProof), NUM_LANES);
        FHE.allowThis(moveLane);
        FHE.allowThis(aimLane);

        if (msg.sender == m.police) {
            if (m.policeSubmittedRound >= m.round) revert AlreadySubmittedRound();
            m.policeMove = moveLane;
            m.policeAim = aimLane;
            m.policeSubmittedRound = m.round;
        } else {
            if (m.thiefSubmittedRound >= m.round) revert AlreadySubmittedRound();
            m.thiefMove = moveLane;
            m.thiefAim = aimLane;
            m.thiefSubmittedRound = m.round;
        }

        m.roundDeadline = block.timestamp + ROUND_TIMEOUT;
        emit TurnSubmitted(matchId, m.round, msg.sender);

        if (m.policeSubmittedRound == m.round && m.thiefSubmittedRound == m.round) {
            _evaluateRoundEncrypted(matchId, m);
        }
    }

    /**
     * @dev Computes hits and randomized shield block under FHE without revealing cover lanes.
     *      Only outcome booleans and aim lanes are marked publicly decryptable; player cover
     *      positions (policeMove / thiefMove) remain encrypted onchain forever.
     */
    function _evaluateRoundEncrypted(uint256 matchId, Match storage m) private {
        euint8 shieldLane = FHE.rem(FHE.randEuint8(), NUM_LANES);

        ebool pMatchedThief = FHE.eq(m.policeAim, m.thiefMove);
        ebool tMatchedPolice = FHE.eq(m.thiefAim, m.policeMove);

        ebool thiefShielded = FHE.and(pMatchedThief, FHE.eq(m.thiefMove, shieldLane));
        ebool policeShielded = FHE.and(tMatchedPolice, FHE.eq(m.policeMove, shieldLane));

        ebool pHit = FHE.and(pMatchedThief, FHE.not(thiefShielded));
        ebool tHit = FHE.and(tMatchedPolice, FHE.not(policeShielded));

        FHE.allowThis(pHit);
        FHE.allowThis(tHit);
        FHE.allowThis(policeShielded);
        FHE.allowThis(thiefShielded);

        FHE.makePubliclyDecryptable(pHit);
        FHE.makePubliclyDecryptable(tHit);
        FHE.makePubliclyDecryptable(policeShielded);
        FHE.makePubliclyDecryptable(thiefShielded);
        FHE.makePubliclyDecryptable(m.policeAim);
        FHE.makePubliclyDecryptable(m.thiefAim);

        m.pendingReveal = PendingReveal({
            policeHit: pHit,
            thiefHit: tHit,
            policeShielded: policeShielded,
            thiefShielded: thiefShielded,
            policeAim: m.policeAim,
            thiefAim: m.thiefAim
        });

        m.status = MatchStatus.AwaitingReveal;
        m.roundDeadline = block.timestamp + ROUND_TIMEOUT;

        bytes32[6] memory handles = [
            FHE.toBytes32(pHit),
            FHE.toBytes32(tHit),
            FHE.toBytes32(policeShielded),
            FHE.toBytes32(thiefShielded),
            FHE.toBytes32(m.policeAim),
            FHE.toBytes32(m.thiefAim)
        ];

        emit RoundReadyForReveal(matchId, m.round, handles);
    }

    /**
     * @notice Finalizes the round using the Zama KMS public decryption proof.
     */
    function finalizeRound(
        uint256 matchId,
        bytes calldata abiEncodedCleartexts,
        bytes calldata decryptionProof
    ) external {
        Match storage m = matches[matchId];
        if (m.status != MatchStatus.AwaitingReveal) revert MatchNotAwaitingReveal();

        bytes32[] memory cts = new bytes32[](6);
        cts[0] = FHE.toBytes32(m.pendingReveal.policeHit);
        cts[1] = FHE.toBytes32(m.pendingReveal.thiefHit);
        cts[2] = FHE.toBytes32(m.pendingReveal.policeShielded);
        cts[3] = FHE.toBytes32(m.pendingReveal.thiefShielded);
        cts[4] = FHE.toBytes32(m.pendingReveal.policeAim);
        cts[5] = FHE.toBytes32(m.pendingReveal.thiefAim);

        FHE.checkSignatures(cts, abiEncodedCleartexts, decryptionProof);

        (
            bool pHit,
            bool tHit,
            bool pShielded,
            bool tShielded,
            uint8 pAim,
            uint8 tAim
        ) = abi.decode(abiEncodedCleartexts, (bool, bool, bool, bool, uint8, uint8));

        if (pHit && m.thiefHp > 0) m.thiefHp -= 1;
        if (tHit && m.policeHp > 0) m.policeHp -= 1;

        Winner roundWinner = Winner.None;
        if (m.policeHp == 0 && m.thiefHp == 0) {
            roundWinner = Winner.Draw;
        } else if (m.thiefHp == 0) {
            roundWinner = Winner.Police;
        } else if (m.policeHp == 0) {
            roundWinner = Winner.Thief;
        }

        uint8 resolvedRound = m.round;
        m.winner = roundWinner;

        if (roundWinner != Winner.None) {
            m.status = MatchStatus.Finished;
        } else {
            m.round += 1;
            m.status = MatchStatus.Active;
            m.roundDeadline = block.timestamp + ROUND_TIMEOUT;
        }

        emit RoundResolved(
            matchId,
            resolvedRound,
            pHit,
            tHit,
            pShielded,
            tShielded,
            pAim,
            tAim,
            m.policeHp,
            m.thiefHp,
            roundWinner
        );
    }

    /**
     * @notice Allows the active player to claim victory if the opponent stalls past ROUND_TIMEOUT.
     */
    function claimTimeoutVictory(uint256 matchId) external {
        Match storage m = matches[matchId];
        if (m.status != MatchStatus.Active) revert MatchNotActive();
        if (msg.sender != m.police && msg.sender != m.thief) revert NotMatchParticipant();
        if (block.timestamp < m.roundDeadline) revert TimeoutNotReached();

        bool pDone = m.policeSubmittedRound >= m.round;
        bool tDone = m.thiefSubmittedRound >= m.round;

        if (pDone && !tDone) {
            m.winner = Winner.Police;
        } else if (tDone && !pDone) {
            m.winner = Winner.Thief;
        } else {
            m.winner = Winner.Draw;
        }

        m.status = MatchStatus.Finished;
        emit MatchFinishedByTimeout(matchId, m.winner);
    }

    function getMatchSummary(uint256 matchId)
        external
        view
        returns (
            address police,
            address thief,
            uint8 policeHp,
            uint8 thiefHp,
            uint8 round,
            uint8 policeSubmittedRound,
            uint8 thiefSubmittedRound,
            uint256 roundDeadline,
            MatchStatus status,
            Winner winner
        )
    {
        Match storage m = matches[matchId];
        return (
            m.police,
            m.thief,
            m.policeHp,
            m.thiefHp,
            m.round,
            m.policeSubmittedRound,
            m.thiefSubmittedRound,
            m.roundDeadline,
            m.status,
            m.winner
        );
    }

    function getPendingRevealHandles(uint256 matchId) external view returns (bytes32[6] memory handles) {
        Match storage m = matches[matchId];
        handles[0] = FHE.toBytes32(m.pendingReveal.policeHit);
        handles[1] = FHE.toBytes32(m.pendingReveal.thiefHit);
        handles[2] = FHE.toBytes32(m.pendingReveal.policeShielded);
        handles[3] = FHE.toBytes32(m.pendingReveal.thiefShielded);
        handles[4] = FHE.toBytes32(m.pendingReveal.policeAim);
        handles[5] = FHE.toBytes32(m.pendingReveal.thiefAim);
    }
}
