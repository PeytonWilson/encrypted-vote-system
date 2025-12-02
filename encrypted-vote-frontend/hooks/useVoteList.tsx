"use client";

import { ethers } from "ethers";
import { useEffect, useMemo, useState } from "react";
import { EncryptedVoteAddresses } from "@/abi/EncryptedVoteAddresses";
import { EncryptedVoteABI } from "@/abi/EncryptedVoteABI";

export type VoteInfo = {
  voteId: bigint;
  title: string;
  description: string;
  creator: string;
  createdAt: bigint;
  deadline: bigint;
  status: number; // 0=Active, 1=Ended, 2=Decrypted
  voteType: number; // 0=Single, 1=Multiple, 2=Weighted
  options: string[];
  isWhitelist: boolean;
  totalVotes: bigint;
};

export function useVoteList(
  chainId: number | undefined,
  provider: ethers.ContractRunner | undefined
) {
  const [votes, setVotes] = useState<VoteInfo[]>([]);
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
    if (!contractAddress || !provider) {
      setVotes([]);
      return;
    }

    const loadVotes = async () => {
      setIsLoading(true);
      setError(undefined);

      try {
        const contract = new ethers.Contract(
          contractAddress,
          EncryptedVoteABI.abi,
          provider
        );

        const voteIds = await contract.getAllVoteIds();
        const votePromises = voteIds.map(async (voteId: bigint) => {
          const vote = await contract.getVote(voteId);
          return {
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
          } as VoteInfo;
        });

        const loadedVotes = await Promise.all(votePromises);
        setVotes(loadedVotes);
      } catch (err) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Failed to load votes");
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadVotes();
  }, [contractAddress, provider]);

  return { votes, isLoading, error, contractAddress };
}

