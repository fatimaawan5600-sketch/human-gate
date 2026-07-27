import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from 'wagmi';
import { SBT_ADDRESS, AIRDROP_ADDRESS, SBT_ABI, AIRDROP_ABI } from '@/config/wagmi';

export interface UseHumanGateReturn {
  // Wallet connection
  address: `0x${string}` | undefined;
  isConnected: boolean;

  // SBT status
  hasSBT: boolean;
  isSBTLoading: boolean;
  refetchSBT: () => void;

  // Airdrop claim status
  hasClaimed: boolean;
  isClaimedLoading: boolean;

  // Claim function
  claimAirdrop: () => void;
  isClaiming: boolean;
  isClaimSuccess: boolean;
  claimTxHash: `0x${string}` | undefined;
}

export function useHumanGate(): UseHumanGateReturn {
  // Wallet connection
  const { address, isConnected } = useAccount();

  // Read: Check if user has SBT (balanceOf > 0)
  const {
    data: sbtBalance,
    isLoading: isSBTLoading,
    refetch: refetchSBT,
  } = useReadContract({
    address: SBT_ADDRESS,
    abi: SBT_ABI,
    functionName: 'balanceOf',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address, // Only run query if wallet is connected
    },
  });

  // Read: Check if user has already claimed airdrop
  const {
    data: hasClaimedData,
    isLoading: isClaimedLoading,
  } = useReadContract({
    address: AIRDROP_ADDRESS,
    abi: AIRDROP_ABI,
    functionName: 'hasClaimed',
    args: address ? [address] : undefined,
    query: {
      enabled: !!address, // Only run query if wallet is connected
    },
  });

  // Write: Claim airdrop
  const {
    writeContract,
    data: claimTxHash,
    isPending: isWritePending,
  } = useWriteContract();

  // Wait for transaction confirmation
  const { isLoading: isConfirming, isSuccess: isClaimSuccess } = useWaitForTransactionReceipt({
    hash: claimTxHash,
  });

  // Claim function
  const claimAirdrop = () => {
    writeContract({
      address: AIRDROP_ADDRESS,
      abi: AIRDROP_ABI,
      functionName: 'claim',
    });
  };

  // Convert sbtBalance (uint256) to boolean
  const hasSBT = sbtBalance !== undefined && sbtBalance !== null && Number(sbtBalance) > 0;

  // Convert hasClaimed data to boolean
  const hasClaimed = hasClaimedData === true;

  // isClaiming = transaction is being written OR waiting for confirmation
  const isClaiming = isWritePending || isConfirming;

  return {
    address,
    isConnected,
    hasSBT,
    isSBTLoading,
    refetchSBT,
    hasClaimed,
    isClaimedLoading,
    claimAirdrop,
    isClaiming,
    isClaimSuccess,
    claimTxHash,
  };
}
