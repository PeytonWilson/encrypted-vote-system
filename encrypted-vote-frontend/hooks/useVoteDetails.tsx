"use client";

import { ethers } from "ethers";
import { useEffect, useMemo, useState } from "react";
import { EncryptedVoteAddresses } from "@/abi/EncryptedVoteAddresses";
import { EncryptedVoteABI } from "@/abi/EncryptedVoteABI";
import { VoteInfo } from "./useVoteList";

export function useVoteDetails(
  voteId: bigint | undefined,
  chainId: number | undefined,
  provider: ethers.ContractRunner | undefined,
  userAddress: string | undefined
) {
  const [vote, setVote] = useState<VoteInfo | undefined>(undefined);
  const [hasVoted, setHasVoted] = useState<boolean>(false);
  const [isEligible, setIsEligible] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);

  const contractAddress = useMemo(() => {
    if (!chainId) return undefined;
    const entry =
      EncryptedVoteAddresses[chainId.toString() as keyof typeof EncryptedVoteAddresses];
    if (!entry || !("address" in entry) || entry.address === ethers.ZeroAddress) {
      return undefined;
    }
    return entry.address as `0x${string}`;
  }, [chainId]);

  useEffect(() => {
    if (!voteId || !contractAddress || !provider) {
      setVote(undefined);
      return;
    }

    const loadVoteDetails = async () => {
      setIsLoading(true);
      setError(undefined);

      try {
        const contract = new ethers.Contract(
          contractAddress,
          EncryptedVoteABI.abi,
          provider
        );

        const [voteData, voted, eligible] = await Promise.all([
          contract.getVote(voteId),
          userAddress ? contract.hasVoted(voteId, userAddress) : Promise.resolve(false),
          userAddress ? contract.isEligible(voteId, userAddress) : Promise.resolve(true),
        ]);

        setVote({
          voteId,
          title: voteData.title,
          description: voteData.description,
          creator: voteData.creator,
          createdAt: voteData.createdAt,
          deadline: voteData.deadline,
          status: Number(voteData.status),
          voteType: Number(voteData.voteType),
          options: voteData.options,
          isWhitelist: voteData.isWhitelist,
          totalVotes: voteData.totalVotes,
        });

        setHasVoted(voted);
        setIsEligible(eligible);
      } catch (err) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Failed to load vote details");
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadVoteDetails();
  }, [voteId, contractAddress, provider, userAddress]);

  return { vote, hasVoted, isEligible, isLoading, error };
}

