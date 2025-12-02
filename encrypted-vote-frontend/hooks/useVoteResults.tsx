"use client";

import { ethers } from "ethers";
import { useEffect, useMemo, useState } from "react";
import { EncryptedVoteAddresses } from "@/abi/EncryptedVoteAddresses";
import { EncryptedVoteABI } from "@/abi/EncryptedVoteABI";
import { VoteInfo } from "./useVoteList";

export type VoteResult = {
  vote: VoteInfo;
  decryptedCounts: bigint[];
  totalVotes: bigint;
};

export function useVoteResults(
  chainId: number | undefined,
  provider: ethers.ContractRunner | undefined
) {
  const [results, setResults] = useState<VoteResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  const contractAddress = useMemo(() => {
    if (!chainId) return undefined;
    const entry =
      EncryptedVoteAddresses[chainId.toString() as keyof typeof EncryptedVoteAddresses];
    if (!entry || !("address" in entry) || entry.address === ethers.ZeroAddress) {
      return undefined;
    }
    return entry.address as `0x${string}`;
  }, [chainId]);

  const loadResults = async () => {
    if (!contractAddress || !provider) {
      setResults([]);
      return;
    }

    setIsLoading(true);
    setError(undefined);

    try {
      const contract = new ethers.Contract(
        contractAddress,
        EncryptedVoteABI.abi,
        provider
      );

      const voteIds = await contract.getAllVoteIds();
      const resultPromises = voteIds.map(async (voteId: bigint) => {
        const vote = await contract.getVote(voteId);
        
        if (Number(vote.status) !== 2) {
          return null;
        }

        const decryptedCounts = await contract.getDecryptedResult(voteId);
        
        return {
          vote: {
            voteId,
            title: vote.title,
            description: vote.description,
            creator: vote.creator,
            createdAt: vote.createdAt,
            deadline: vote.deadline,
            status: Number(vote.status),
            voteType: Number(vote.voteType),
            options: vote.options,
            isWhitelist: vote.isWhitelist,
            totalVotes: vote.totalVotes,
          } as VoteInfo,
          decryptedCounts: decryptedCounts.map((c: bigint) => c),
          totalVotes: vote.totalVotes,
        } as VoteResult;
      });

      const loadedResults = await Promise.all(resultPromises);
      setResults(loadedResults.filter((r): r is VoteResult => r !== null));
    } catch (err) {
      if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to load results");
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadResults();
  }, [contractAddress, provider, refreshTrigger]);

  const refreshResults = () => {
    setRefreshTrigger(prev => prev + 1);
  };

  return { results, isLoading, error, refreshResults };
}

