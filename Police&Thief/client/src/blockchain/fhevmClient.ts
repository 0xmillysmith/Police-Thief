import { BrowserProvider, Contract, Interface } from "ethers";
import { createInstance, initSDK, SepoliaConfig, type FhevmInstance } from "@zama-fhe/relayer-sdk/web";
import { POLICE_AND_THIEF_ARENA_ABI } from "./arenaAbi";
import type { Lane } from "../types/game";

export const SEPOLIA_CHAIN_ID = 11155111;
export const CONTRACT_ADDRESS = (import.meta.env.VITE_CONTRACT_ADDRESS as string | undefined) || "";

let cachedInstance: FhevmInstance | null = null;
let sdkInitialized = false;

export async function connectMetaMask(): Promise<{ address: string; chainId: number }> {
  const eth = (window as unknown as { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
  if (!eth) {
    throw new Error("MetaMask not detected. Please install MetaMask to play Sepolia FHEVM mode.");
  }
  const provider = new BrowserProvider(eth);
  const accounts = (await provider.send("eth_requestAccounts", [])) as string[];
  const network = await provider.getNetwork();
  return {
    address: accounts[0],
    chainId: Number(network.chainId),
  };
}

export async function switchToSepolia(): Promise<void> {
  const eth = (window as unknown as { ethereum?: { request: (args: { method: string; params?: unknown[] }) => Promise<unknown> } }).ethereum;
  if (!eth) throw new Error("MetaMask not detected.");
  try {
    await eth.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0xaa36a7" }],
    });
  } catch (err: unknown) {
    const code = (err as { code?: number })?.code;
    if (code === 4902) {
      await eth.request({
        method: "wallet_addEthereumChain",
        params: [
          {
            chainId: "0xaa36a7",
            chainName: "Ethereum Sepolia Testnet",
            nativeCurrency: { name: "SepoliaETH", symbol: "ETH", decimals: 18 },
            rpcUrls: ["https://ethereum-sepolia-rpc.publicnode.com"],
            blockExplorerUrls: ["https://sepolia.etherscan.io"],
          },
        ],
      });
    } else {
      throw err;
    }
  }
}

export async function getFhevmInstance(): Promise<FhevmInstance> {
  if (cachedInstance) return cachedInstance;
  const eth = (window as unknown as { ethereum?: unknown }).ethereum;
  if (!eth) throw new Error("Ethereum wallet provider required for Zama Relayer SDK.");

  if (!sdkInitialized) {
    await initSDK();
    sdkInitialized = true;
  }

  cachedInstance = await createInstance({
    ...SepoliaConfig,
    network: eth as never,
  });
  return cachedInstance;
}

export async function createOnchainMatch(
  opponentAddress: string,
  hostIsPolice: boolean
): Promise<{ matchId: string; txHash: string }> {
  if (!CONTRACT_ADDRESS) {
    throw new Error("VITE_CONTRACT_ADDRESS is not configured yet. Deploy PoliceAndThiefArena.sol to Sepolia first.");
  }
  const eth = (window as unknown as { ethereum?: unknown }).ethereum;
  if (!eth) throw new Error("MetaMask not detected.");

  const provider = new BrowserProvider(eth as never);
  const signer = await provider.getSigner();
  const contract = new Contract(CONTRACT_ADDRESS, POLICE_AND_THIEF_ARENA_ABI, signer);

  const tx = await contract.createMatch(opponentAddress, hostIsPolice);
  const receipt = await tx.wait();

  const iface = new Interface(POLICE_AND_THIEF_ARENA_ABI);
  let matchId = "1";
  for (const log of receipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed && parsed.name === "MatchCreated") {
        matchId = parsed.args.matchId.toString();
        break;
      }
    } catch {
      // Ignore unrelated logs
    }
  }

  return { matchId, txHash: receipt.hash as string };
}

export async function submitEncryptedMoveOnchain(params: {
  matchId: string;
  playerAddress: string;
  moveLane: Lane;
  aimLane: Lane;
  onStatus: (msg: string) => void;
}): Promise<{
  awaitingReveal: boolean;
  resolved?: {
    round: number;
    policeHit: boolean;
    thiefHit: boolean;
    policeShielded: boolean;
    thiefShielded: boolean;
    policeAim: Lane;
    thiefAim: Lane;
    policeHp: number;
    thiefHp: number;
    txHash: string;
  };
}> {
  if (!CONTRACT_ADDRESS) {
    throw new Error("VITE_CONTRACT_ADDRESS is not set.");
  }
  const eth = (window as unknown as { ethereum?: unknown }).ethereum;
  if (!eth) throw new Error("MetaMask not detected.");

  params.onStatus("Encrypting cover & aim with Zama FHEVM...");
  const fhe = await getFhevmInstance();
  const input = fhe.createEncryptedInput(CONTRACT_ADDRESS, params.playerAddress);
  input.add8(params.moveLane);
  input.add8(params.aimLane);
  const encrypted = await input.encrypt();

  params.onStatus("Confirm encrypted transaction in MetaMask...");
  const provider = new BrowserProvider(eth as never);
  const signer = await provider.getSigner();
  const contract = new Contract(CONTRACT_ADDRESS, POLICE_AND_THIEF_ARENA_ABI, signer);

  const tx = await contract.submitEncryptedTurn(
    BigInt(params.matchId),
    encrypted.handles[0],
    encrypted.handles[1],
    encrypted.inputProof
  );
  params.onStatus("Waiting for Sepolia confirmation...");
  await tx.wait();

  // Check if both players submitted -> status == 1 (AwaitingReveal)
  const summary = await contract.getMatchSummary(BigInt(params.matchId));
  const status = Number(summary[8]);
  if (status !== 1) {
    return { awaitingReveal: true };
  }

  params.onStatus("Requesting KMS public decryption proof...");
  const handles: string[] = Array.from(await contract.getPendingRevealHandles(BigInt(params.matchId)));
  const decrypted = await fhe.publicDecrypt(handles);

  params.onStatus("Verifying KMS proof & finalizing round onchain...");
  const finalizeTx = await contract.finalizeRound(
    BigInt(params.matchId),
    decrypted.abiEncodedClearValues,
    decrypted.decryptionProof
  );
  const finalizeReceipt = await finalizeTx.wait();

  const iface = new Interface(POLICE_AND_THIEF_ARENA_ABI);
  for (const log of finalizeReceipt.logs) {
    try {
      const parsed = iface.parseLog(log);
      if (parsed && parsed.name === "RoundResolved") {
        return {
          awaitingReveal: false,
          resolved: {
            round: Number(parsed.args.round),
            policeHit: Boolean(parsed.args.policeHit),
            thiefHit: Boolean(parsed.args.thiefHit),
            policeShielded: Boolean(parsed.args.policeShielded),
            thiefShielded: Boolean(parsed.args.thiefShielded),
            policeAim: Number(parsed.args.policeAim) as Lane,
            thiefAim: Number(parsed.args.thiefAim) as Lane,
            policeHp: Number(parsed.args.policeHp),
            thiefHp: Number(parsed.args.thiefHp),
            txHash: finalizeReceipt.hash as string,
          },
        };
      }
    } catch {
      // Ignore unrelated logs
    }
  }

  return { awaitingReveal: false };
}
