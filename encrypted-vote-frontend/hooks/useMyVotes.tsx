"use client";

import { ethers } from "ethers";
import { useEffect, useMemo, useState } from "react";
import { EncryptedVoteAddresses } from "@/abi/EncryptedVoteAddresses";
import { EncryptedVoteABI } from "@/abi/EncryptedVoteABI";

export type MyVoteRecord = {
  voteId: bigint;
  timestamp: bigint;
  txHash: string;
  exists: boolean;
};

export function useMyVotes(
  userAddress: string | undefined,
  chainId: number | undefined,
  provider: ethers.ContractRunner | undefined
) {
  const [voteRecords, setVoteRecords] = useState<MyVoteRecord[]>([]);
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
    if (!contractAddress || !provider || !userAddress) {
      setVoteRecords([]);
      return;
    }

    const loadMyVotes = async () => {
      setIsLoading(true);
      setError(undefined);

      try {
        const contract = new ethers.Contract(
          contractAddress,
          EncryptedVoteABI.abi,
          provider
        );

        const voteIds = await contract.getAllVoteIds();
        const recordPromises = voteIds.map(async (voteId: bigint) => {
          const record = await contract.getVoteRecord(voteId, userAddress);
          return {
            voteId,
            timestamp: record.timestamp,
            txHash: record.txHash,
            exists: record.exists,
          } as MyVoteRecord;
        });

        const records = await Promise.all(recordPromises);
        setVoteRecords(records.filter(r => r.exists));
      } catch (err) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("Failed to load vote records");
        }
      } finally {
        setIsLoading(false);
      }
    };

    loadMyVotes();
  }, [contractAddress, provider, userAddress]);

  return { voteRecords, isLoading, error };
}

