"use client";

import { ethers } from "ethers";
import { useEffect, useMemo, useState } from "react";
import { EncryptedVoteAddresses } from "@/abi/EncryptedVoteAddresses";
import { EncryptedVoteABI } from "@/abi/EncryptedVoteABI";

export function useIsAdmin(
  userAddress: string | undefined,
  chainId: number | undefined,
  provider: ethers.ContractRunner | undefined
) {
  const [isAdmin, setIsAdmin] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(false);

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
      setIsAdmin(false);
      return;
    }

    const checkAdmin = async () => {
      setIsLoading(true);
      try {
        const contract = new ethers.Contract(
          contractAddress,
          EncryptedVoteABI.abi,
          provider
        );

        const adminAddress = await contract.admin();
        setIsAdmin(adminAddress.toLowerCase() === userAddress.toLowerCase());
      } catch {
        setIsAdmin(false);
      } finally {
        setIsLoading(false);
      }
    };

    checkAdmin();
  }, [contractAddress, provider, userAddress]);

  return { isAdmin, isLoading };
}

