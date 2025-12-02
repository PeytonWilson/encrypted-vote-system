"use client";

import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useEncryptedVote } from "@/hooks/useEncryptedVote";
import { useVoteDetails } from "@/hooks/useVoteDetails";
import { useState } from "react";
import { useNotify } from "@/components/NotificationProvider";

function parseVoteId(input: string | null): bigint | null {
  if (!input) return null;
  try {
    if (!/^\d+$/.test(input)) return null;
    return BigInt(input);
  } catch {
    return null;
  }
}

export default function VoteDetailsClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { notify } = useNotify();

  const voteId = parseVoteId(searchParams.get("voteId"));

  const signer = useMetaMaskEthersSigner();
  const { storage } = useInMemoryStorage();
  const { instance } = useFhevm({
    provider: signer.provider,
    chainId: signer.chainId,
    enabled: true,
  });

  const voteContract = useEncryptedVote({
    instance,
    fhevmDecryptionSignatureStorage: storage,
    eip1193Provider: signer.provider,
    chainId: signer.chainId,
    ethersSigner: signer.ethersSigner,
    ethersReadonlyProvider: signer.ethersReadonlyProvider,
    sameChain: signer.sameChain,
    sameSigner: signer.sameSigner,
  });

  const { vote, hasVoted, isEligible, isLoading, error } = useVoteDetails(
    voteId ?? undefined,
    signer.chainId,
    signer.ethersReadonlyProvider,
    signer.accounts?.[0]
  );

  const { isConnected, connect, accounts } = signer;
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  // Check if current user is the vote creator
  const isCreator = vote && accounts?.[0] ? vote.creator.toLowerCase() === accounts[0].toLowerCase() : false;

  const handleSubmitVote = async () => {
    if (!voteId) {
      notify({
        title: "Invalid Vote",
        message: "Missing or invalid voteId in the URL. Please open a vote from the list.",
        variant: "error",
      });
      return;
    }

    if (!isConnected || !selectedOption) {
      notify({
        title: "Action Required",
        message: "Please connect your wallet and select an option before submitting.",
        variant: "info",
      });
      return;
    }

    if (!voteContract.canSubmitVote) {
      notify({
        title: "Contract Not Available",
        message: "Please make sure you are connected to the correct network and the contract is deployed.",
        variant: "error",
      });
      return;
    }

    try {
      const receipt = await voteContract.submitVote(voteId, selectedOption);

      if (receipt) {
        notify({
          title: "Vote Submitted",
          message: "Your encrypted vote has been submitted successfully.",
          variant: "success",
        });
        router.push("/");
      }
    } catch (submitError) {
      if (submitError instanceof Error) {
        notify({
          title: "Submit Vote Failed",
          message: submitError.message,
          variant: "error",
        });
      } else {
        notify({
          title: "Submit Vote Failed",
          message: "An unexpected error occurred.",
          variant: "error",
        });
      }
    }
  };

  const isActive = vote?.status === 0; // 0 = Active
  const deadlinePassed = vote ? Date.now() / 1000 > Number(vote.deadline) : false;
  // Show end vote button if: connected, is creator, and active (creator can end vote at any time)
  const canEndVote = isConnected && isCreator && isActive;

  const handleEndVote = async () => {
    if (!voteId) {
      notify({
        title: "Invalid Vote",
        message: "Missing or invalid voteId in the URL.",
        variant: "error",
      });
      return;
    }

    if (!isConnected || !isCreator) {
      notify({
        title: "Permission Denied",
        message: "Only the vote creator can end this vote.",
        variant: "error",
      });
      return;
    }

    if (!vote || vote.status !== 0) {
      notify({
        title: "Invalid State",
        message: "This vote is not active.",
        variant: "error",
      });
      return;
    }

    try {
      const receipt = await voteContract.endVote(voteId);
      if (receipt) {
        notify({
          title: "Vote Ended",
          message: "The vote has been ended successfully.",
          variant: "success",
        });
        router.refresh();
      }
    } catch (endError) {
      if (endError instanceof Error) {
        notify({
          title: "End Vote Failed",
          message: endError.message,
          variant: "error",
        });
      } else {
        notify({
          title: "End Vote Failed",
          message: "An unexpected error occurred.",
          variant: "error",
        });
      }
    }
  };

  if (!voteId) {
    return (
      <main className="min-h-screen">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center">
            <div className="text-6xl mb-4">🔎</div>
            <p className="text-xl font-semibold mb-3">Vote not specified</p>
            <p className="text-muted-foreground mb-6">Open a vote from the list to view its details.</p>
            <Link
              href="/"
              className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors"
            >
              ← Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="min-h-screen">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4" />
            <p className="text-muted-foreground text-lg">Loading vote details...</p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !vote) {
    return (
      <main className="min-h-screen">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center">
            <div className="text-6xl mb-4">😕</div>
            <p className="text-destructive text-xl font-semibold mb-4">Error: {error || "Vote not found"}</p>
            <Link
              href="/"
              className="inline-block px-6 py-3 bg-primary text-primary-foreground rounded-xl font-semibold hover:bg-primary/90 transition-colors"
            >
              ← Back to Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <Link href="/" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
              <span>←</span> Back to Home
            </Link>
          </div>

          <div className="mb-8 p-8 bg-card rounded-2xl border-2 border-border">
            <h1 className="text-4xl font-bold mb-4 gradient-text">{vote.title}</h1>
            <p className="text-lg text-muted-foreground mb-6">{vote.description}</p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-6 border-t border-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <span>⏰</span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Deadline</p>
                  <p className="font-semibold text-sm">{new Date(Number(vote.deadline) * 1000).toLocaleString()}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <span>🗳️</span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Total Votes</p>
                  <p className="font-semibold text-sm">{vote.totalVotes.toString()}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                  <span>📊</span>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <p className="font-semibold text-sm">{vote.status === 0 ? "Active" : vote.status === 1 ? "Ended" : "Decrypted"}</p>
                </div>
              </div>
            </div>

            {deadlinePassed && vote.status === 0 && (
              <div className="mt-4 p-3 bg-yellow-500/10 border border-yellow-500/20 rounded-lg">
                <p className="text-sm text-yellow-600 dark:text-yellow-400 flex items-center gap-2">
                  <span>⚠️</span> Deadline has passed
                </p>
              </div>
            )}
          </div>

          {!isConnected ? (
            <div className="text-center mb-8 p-8 bg-card rounded-2xl border-2 border-border">
              <div className="text-4xl mb-4">🔐</div>
              <p className="text-muted-foreground mb-6">Connect your wallet to participate in this vote</p>
              <button
                onClick={connect}
                className="px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30"
              >
                Connect Wallet
              </button>
            </div>
          ) : (
            <div className="mb-8 p-4 bg-muted/50 rounded-xl border border-border">
              <p className="text-sm text-muted-foreground flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                Connected: {accounts?.[0]?.slice(0, 6)}...{accounts?.[0]?.slice(-4)}
              </p>
            </div>
          )}

          {isConnected && !isEligible && (
            <div className="mb-6 p-6 bg-destructive/10 border-2 border-destructive/20 rounded-2xl">
              <p className="text-destructive font-medium flex items-center gap-2">
                <span>⚠️</span> You are not eligible to vote in this poll.
              </p>
            </div>
          )}

          {isConnected && hasVoted && (
            <div className="mb-6 p-6 bg-green-500/10 border-2 border-green-500/20 rounded-2xl">
              <p className="text-green-600 dark:text-green-400 font-medium flex items-center gap-2">
                <span>✓</span> You have already voted in this poll.
              </p>
            </div>
          )}

          {isActive && isConnected && isEligible && !hasVoted && (
            <div className="mb-6 p-8 bg-card rounded-2xl border-2 border-border">
              <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                <span>🗳️</span> Select Your Choice
              </h2>
              <div className="space-y-4 mb-6">
                {vote.options.map((option, index) => (
                  <label
                    key={index}
                    className={`flex items-center space-x-4 p-5 bg-muted/50 rounded-xl border-2 cursor-pointer transition-all ${
                      selectedOption === index + 1 ? "border-primary bg-primary/5 shadow-lg shadow-primary/10" : "border-border hover:border-primary/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="voteOption"
                      value={index + 1}
                      checked={selectedOption === index + 1}
                      onChange={() => setSelectedOption(index + 1)}
                      className="h-5 w-5 text-primary focus:ring-primary"
                    />
                    <span className="flex-grow text-lg font-medium">{option}</span>
                    {selectedOption === index + 1 && <span className="text-primary text-xl">✓</span>}
                  </label>
                ))}
              </div>

              <button
                onClick={handleSubmitVote}
                disabled={!selectedOption || voteContract.isSubmitting}
                className="w-full px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed text-lg"
              >
                {voteContract.isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <span className="inline-block animate-spin rounded-full h-5 w-5 border-b-2 border-primary-foreground" />
                    Submitting Vote...
                  </span>
                ) : (
                  "Submit Vote"
                )}
              </button>

              {voteContract.message && <p className="text-sm text-muted-foreground mt-4 text-center">{voteContract.message}</p>}
            </div>
          )}

          {isActive && canEndVote && (
            <div className="mb-6 p-6 bg-blue-500/10 border-2 border-blue-500/20 rounded-2xl">
              <p className="text-blue-600 dark:text-blue-400 mb-4 font-medium">
                {deadlinePassed
                  ? "The vote deadline has passed. As the vote creator, you can end this vote."
                  : "As the vote creator, you can end this vote at any time, even before the deadline."}
              </p>
              <button
                onClick={handleEndVote}
                disabled={voteContract.isEnding}
                className="px-6 py-3 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/20 hover:shadow-xl hover:shadow-blue-500/30 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {voteContract.isEnding ? (
                  <span className="flex items-center gap-2">
                    <span className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                    Ending Vote...
                  </span>
                ) : (
                  "End Vote"
                )}
              </button>
              {voteContract.message && <p className="text-sm text-blue-700 dark:text-blue-300 mt-3">{voteContract.message}</p>}
            </div>
          )}

          {isActive && deadlinePassed && !isCreator && (
            <div className="mb-6 p-6 bg-yellow-500/10 border-2 border-yellow-500/20 rounded-2xl">
              <p className="text-yellow-600 dark:text-yellow-400 font-medium">
                The vote deadline has passed. Only the vote creator can end this vote.
                {isConnected && (
                  <span className="block mt-3 text-sm space-y-1">
                    <span className="block">Your address: {accounts?.[0]?.slice(0, 6)}...{accounts?.[0]?.slice(-4)}</span>
                    <span className="block">Creator address: {vote.creator.slice(0, 6)}...{vote.creator.slice(-4)}</span>
                  </span>
                )}
              </p>
            </div>
          )}

          {!isActive && (
            <div className="mb-6 p-8 bg-card rounded-2xl border-2 border-border text-center">
              <div className="text-5xl mb-4">🔒</div>
              <p className="text-xl font-semibold mb-2">This vote has ended</p>
              <p className="text-muted-foreground mb-6">View results on the Results page</p>
              <Link
                href="/results"
                className="inline-block px-6 py-3 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30"
              >
                View Results →
              </Link>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

