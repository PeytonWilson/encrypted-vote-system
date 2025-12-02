"use client";

import { ethers } from "ethers";
import {
  RefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { FhevmInstance, UserDecryptResults } from "@/fhevm/fhevmTypes";
import { FhevmDecryptionSignature } from "@/fhevm/FhevmDecryptionSignature";
import { GenericStringStorage } from "@/fhevm/GenericStringStorage";
import { EncryptedVoteAddresses } from "@/abi/EncryptedVoteAddresses";
import { EncryptedVoteABI } from "@/abi/EncryptedVoteABI";

export type ClearValueType = {
  handle: string;
  clear: string | bigint | boolean;
};

type EncryptedVoteInfoType = {
  abi: typeof EncryptedVoteABI.abi;
  address?: `0x${string}`;
  chainId?: number;
  chainName?: string;
};

function getEncryptedVoteByChainId(
  chainId: number | undefined
): EncryptedVoteInfoType {
  if (!chainId) {
    return { abi: EncryptedVoteABI.abi };
  }

  const entry =
    EncryptedVoteAddresses[chainId.toString() as keyof typeof EncryptedVoteAddresses];

  if (!entry || !("address" in entry) || entry.address === ethers.ZeroAddress) {
    return { abi: EncryptedVoteABI.abi, chainId };
  }

  return {
    address: entry?.address as `0x${string}` | undefined,
    chainId: entry?.chainId ?? chainId,
    chainName: entry?.chainName,
    abi: EncryptedVoteABI.abi,
  };
}

export const useEncryptedVote = (parameters: {
  instance: FhevmInstance | undefined;
  fhevmDecryptionSignatureStorage: GenericStringStorage;
  eip1193Provider: ethers.Eip1193Provider | undefined;
  chainId: number | undefined;
  ethersSigner: ethers.JsonRpcSigner | undefined;
  ethersReadonlyProvider: ethers.ContractRunner | undefined;
  sameChain: RefObject<(chainId: number | undefined) => boolean>;
  sameSigner: RefObject<
    (ethersSigner: ethers.JsonRpcSigner | undefined) => boolean
  >;
}) => {
  const {
    instance,
    fhevmDecryptionSignatureStorage,
    chainId,
    ethersSigner,
    ethersReadonlyProvider,
    sameChain,
    sameSigner,
  } = parameters;

  const [message, setMessage] = useState<string>("");
  const [isCreating, setIsCreating] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isDecrypting, setIsDecrypting] = useState<boolean>(false);
  const [isEnding, setIsEnding] = useState<boolean>(false);

  const contractRef = useRef<EncryptedVoteInfoType | undefined>(undefined);
  const isCreatingRef = useRef<boolean>(false);
  const isSubmittingRef = useRef<boolean>(false);
  const isDecryptingRef = useRef<boolean>(false);
  const isEndingRef = useRef<boolean>(false);

  const encryptedVote = useMemo(() => {
    const c = getEncryptedVoteByChainId(chainId);
    contractRef.current = c;
    if (!c.address) {
      if (chainId === undefined) {
        setMessage(`Please connect your wallet to access the contract.`);
      } else {
        setMessage(`EncryptedVote deployment not found for chainId=${chainId}.`);
      }
    } else {
      // Clear message if contract is found
      setMessage("");
    }
    return c;
  }, [chainId]);

  const isDeployed = useMemo(() => {
    if (!encryptedVote) {
      return undefined;
    }
    return Boolean(encryptedVote.address) && encryptedVote.address !== ethers.ZeroAddress;
  }, [encryptedVote]);

  const canCreateVote = useMemo(() => {
    return (
      encryptedVote.address &&
      instance &&
      ethersSigner &&
      !isCreating
    );
  }, [encryptedVote.address, instance, ethersSigner, isCreating]);

  const canSubmitVote = useMemo(() => {
    return (
      encryptedVote.address &&
      instance &&
      ethersSigner &&
      !isSubmitting
    );
  }, [encryptedVote.address, instance, ethersSigner, isSubmitting]);

  const canDecryptResult = useMemo(() => {
    return (
      encryptedVote.address &&
      instance &&
      ethersSigner &&
      !isDecrypting
    );
  }, [encryptedVote.address, instance, ethersSigner, isDecrypting]);

  const createVote = useCallback(
    async (
      title: string,
      description: string,
      options: string[],
      voteType: number,
      deadline: number,
      isWhitelist: boolean,
      whitelist: string[]
    ) => {
      if (isCreatingRef.current) {
        return;
      }

      if (!encryptedVote.address || !ethersSigner) {
        setMessage("Contract not available");
        return;
      }

      const thisChainId = chainId;
      const thisContractAddress = encryptedVote.address;
      const thisEthersSigner = ethersSigner;

      isCreatingRef.current = true;
      setIsCreating(true);
      setMessage("Creating vote...");

      const run = async () => {
        const isStale = () =>
          thisContractAddress !== contractRef.current?.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const contract = new ethers.Contract(
            thisContractAddress,
            encryptedVote.abi,
            thisEthersSigner
          );

          setMessage("Submitting transaction...");

          const tx: ethers.TransactionResponse = await contract.createVote(
            title,
            description,
            options,
            voteType,
            deadline,
            isWhitelist,
            whitelist
          );

          setMessage(`Waiting for tx:${tx.hash}...`);

          const receipt = await tx.wait();

          let voteId: bigint | undefined;
          if (receipt?.logs) {
            for (const log of receipt.logs) {
              try {
                const parsedLog = contract.interface.parseLog(log);
                if (parsedLog && parsedLog.name === "VoteCreated") {
                  voteId = parsedLog.args[0] as bigint;
                  break;
                }
              } catch {
                // Not the log we're looking for
              }
            }
          }

          if (voteId) {
            setMessage(`Vote created! Vote ID: ${voteId.toString()}`);
          } else {
            setMessage("Vote created! (Vote ID not found in logs)");
          }

          if (isStale()) {
            setMessage("Transaction completed but state changed");
            return;
          }

          return { receipt, voteId };
        } catch (error) {
          if (error instanceof Error) {
            setMessage(`Create vote failed: ${error.message}`);
          } else {
            setMessage("Create vote failed!");
          }
          throw error;
        } finally {
          isCreatingRef.current = false;
          setIsCreating(false);
        }
      };

      return run();
    },
    [
      ethersSigner,
      encryptedVote.address,
      encryptedVote.abi,
      chainId,
      sameChain,
      sameSigner,
    ]
  );

  const submitVote = useCallback(
    async (voteId: bigint, optionId: number) => {
      if (isSubmittingRef.current) {
        return;
      }

      if (!encryptedVote.address || !instance || !ethersSigner) {
        setMessage("Contract or FHEVM instance not available");
        return;
      }

      const thisChainId = chainId;
      const thisContractAddress = encryptedVote.address;
      const thisEthersSigner = ethersSigner;

      isSubmittingRef.current = true;
      setIsSubmitting(true);
      setMessage("Encrypting vote...");

      const run = async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));

        const isStale = () =>
          thisContractAddress !== contractRef.current?.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const input = instance.createEncryptedInput(
            thisContractAddress,
            thisEthersSigner.address
          );
          input.add32(1); // Single vote: value is 1 (will be added to option's counter)

          setMessage("Encrypting...");

          const enc = await input.encrypt();

          if (isStale()) {
            setMessage("Encryption completed but state changed");
            return;
          }

          setMessage("Submitting encrypted vote...");

          const contract = new ethers.Contract(
            thisContractAddress,
            encryptedVote.abi,
            thisEthersSigner
          );

          const tx: ethers.TransactionResponse = await contract.submitVote(
            voteId,
            optionId,
            enc.handles[0],
            enc.inputProof
          );

          setMessage(`Waiting for tx:${tx.hash}...`);

          const receipt = await tx.wait();

          setMessage(`Vote submitted successfully!`);

          if (isStale()) {
            setMessage("Transaction completed but state changed");
            return;
          }

          return receipt;
        } catch (error) {
          if (error instanceof Error) {
            setMessage(`Submit vote failed: ${error.message}`);
          } else {
            setMessage("Submit vote failed!");
          }
          throw error;
        } finally {
          isSubmittingRef.current = false;
          setIsSubmitting(false);
        }
      };

      return run();
    },
    [
      ethersSigner,
      encryptedVote.address,
      encryptedVote.abi,
      instance,
      chainId,
      sameChain,
      sameSigner,
    ]
  );

  const decryptResult = useCallback(
    async (voteId: bigint, optionCount: number) => {
      if (isDecryptingRef.current) {
        return;
      }

      if (!encryptedVote.address || !instance || !ethersSigner) {
        setMessage("Contract or FHEVM instance not available");
        return;
      }

      const thisChainId = chainId;
      const thisContractAddress = encryptedVote.address;
      const thisEthersSigner = ethersSigner;

      isDecryptingRef.current = true;
      setIsDecrypting(true);
      setMessage("Granting decryption permissions...");

      const run = async () => {
        const isStale = () =>
          thisContractAddress !== contractRef.current?.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const contract = new ethers.Contract(
            thisContractAddress,
            encryptedVote.abi,
            thisEthersSigner
          );

          // First, grant decryption permissions
          setMessage("Granting permissions...");
          const grantTx = await contract.grantDecryptionPermissions(voteId);
          await grantTx.wait();

          if (isStale()) {
            setMessage("State changed during permission grant");
            return;
          }

          setMessage("Getting encrypted handles...");

          const handles: string[] = [];
          for (let i = 1; i <= optionCount; i++) {
            const handle = await contract.getVoteCount(voteId, i);
            // Filter out zero handles (uninitialized options)
            // Zero handle (0x0000...0000) is valid but may not be decryptable if no votes were cast
            // We'll include it anyway as it should decrypt to 0
            handles.push(handle);
          }

          // Filter out any invalid handles
          const validHandles = handles.filter(h => h && h !== ethers.ZeroHash);
          
          if (validHandles.length === 0) {
            setMessage("No valid vote counts to decrypt");
            return;
          }

          setMessage("Getting decryption signature...");

          const sig: FhevmDecryptionSignature | null =
            await FhevmDecryptionSignature.loadOrSign(
              instance,
              [encryptedVote.address as `0x${string}`],
              ethersSigner,
              fhevmDecryptionSignatureStorage
            );

          if (!sig) {
            setMessage("Unable to build FHEVM decryption signature");
            return;
          }

          if (isStale()) {
            setMessage("State changed during decryption");
            return;
          }

          setMessage("Decrypting results...");

          const results: UserDecryptResults = await instance.userDecrypt(
            validHandles.map((h) => ({
              handle: h,
              contractAddress: thisContractAddress,
            })),
            sig.privateKey,
            sig.publicKey,
            sig.signature,
            sig.contractAddresses,
            sig.userAddress,
            sig.startTimestamp,
            sig.durationDays
          );

          const decryptedCounts: bigint[] = [];
          // Map decrypted results back to original option order
          // For options with zero handles, use 0
          for (let i = 0; i < handles.length; i++) {
            if (handles[i] === ethers.ZeroHash || !handles[i]) {
              // Option with no votes, count is 0
              decryptedCounts.push(BigInt(0));
            } else {
              const value = results[handles[i] as `0x${string}`];
              // UserDecryptResults returns ClearValueType (bigint | boolean | `0x${string}`)
              // For vote counts, we expect bigint
              if (typeof value === "bigint") {
                decryptedCounts.push(value);
              } else {
                decryptedCounts.push(BigInt(0));
              }
            }
          }

          setMessage("Storing decrypted results...");

          const tx = await contract.decryptResult(voteId, decryptedCounts);
          await tx.wait();

          setMessage("Results decrypted and stored!");

          if (isStale()) {
            setMessage("State changed after decryption");
            return;
          }

          return decryptedCounts;
        } catch (error) {
          if (error instanceof Error) {
            setMessage(`Decrypt result failed: ${error.message}`);
          } else {
            setMessage("Decrypt result failed!");
          }
          throw error;
        } finally {
          isDecryptingRef.current = false;
          setIsDecrypting(false);
        }
      };

      return run();
    },
    [
      fhevmDecryptionSignatureStorage,
      ethersSigner,
      encryptedVote.address,
      encryptedVote.abi,
      instance,
      chainId,
      sameChain,
      sameSigner,
    ]
  );

  const endVote = useCallback(
    async (voteId: bigint) => {
      if (isEndingRef.current) {
        return;
      }

      if (!encryptedVote.address || !ethersSigner) {
        setMessage("Contract not available");
        return;
      }

      const thisChainId = chainId;
      const thisContractAddress = encryptedVote.address;
      const thisEthersSigner = ethersSigner;

      isEndingRef.current = true;
      setIsEnding(true);
      setMessage("Ending vote...");

      const run = async () => {
        const isStale = () =>
          thisContractAddress !== contractRef.current?.address ||
          !sameChain.current(thisChainId) ||
          !sameSigner.current(thisEthersSigner);

        try {
          const contract = new ethers.Contract(
            thisContractAddress,
            encryptedVote.abi,
            thisEthersSigner
          );

          setMessage("Submitting transaction...");

          const tx: ethers.TransactionResponse = await contract.endVote(voteId);

          setMessage(`Waiting for tx:${tx.hash}...`);

          const receipt = await tx.wait();

          setMessage("Vote ended successfully!");

          if (isStale()) {
            setMessage("Transaction completed but state changed");
            return;
          }

          return receipt;
        } catch (error) {
          if (error instanceof Error) {
            setMessage(`End vote failed: ${error.message}`);
          } else {
            setMessage("End vote failed!");
          }
          throw error;
        } finally {
          isEndingRef.current = false;
          setIsEnding(false);
        }
      };

      return run();
    },
    [
      ethersSigner,
      encryptedVote.address,
      encryptedVote.abi,
      chainId,
      sameChain,
      sameSigner,
    ]
  );

  return {
    contractAddress: encryptedVote.address,
    canCreateVote,
    canSubmitVote,
    canDecryptResult,
    createVote,
    submitVote,
    decryptResult,
    endVote,
    message,
    isCreating,
    isSubmitting,
    isDecrypting,
    isEnding,
    isDeployed,
  };
};

