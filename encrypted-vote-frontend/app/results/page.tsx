"use client";

import Link from "next/link";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useVoteResults } from "@/hooks/useVoteResults";
import { useVoteList } from "@/hooks/useVoteList";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useEncryptedVote } from "@/hooks/useEncryptedVote";
import { useIsAdmin } from "@/hooks/useIsAdmin";
import { useNotify } from "@/components/NotificationProvider";

export default function ResultsPage() {
  const signer = useMetaMaskEthersSigner();
  const { notify } = useNotify();
  const { results, isLoading, error, refreshResults } = useVoteResults(
    signer.chainId,
    signer.ethersReadonlyProvider
  );
  const { votes } = useVoteList(signer.chainId, signer.ethersReadonlyProvider);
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

  const { isAdmin } = useIsAdmin(
    signer.accounts?.[0],
    signer.chainId,
    signer.ethersReadonlyProvider
  );

  const { isConnected, accounts } = signer;
  const endedVotes = votes.filter(v => v.status === 1);
  
  // Check if contract is available
  const contractAvailable = signer.chainId && voteContract.isDeployed;
  
  // Check which ended votes the current user can decrypt (admin or creator)
  const endedVotesWithPermission = endedVotes.map(vote => {
    const isCreator = accounts?.[0] 
      ? vote.creator.toLowerCase() === accounts[0].toLowerCase() 
      : false;
    return {
      ...vote,
      canDecrypt: contractAvailable && (isAdmin || isCreator)
    };
  });

  const handleDecrypt = async (voteId: bigint, optionCount: number) => {
    if (!voteContract.canDecryptResult) {
      notify({
        title: "Cannot Decrypt",
        message: "Please check your wallet connection, network, and contract deployment.",
        variant: "error",
      });
      return;
    }

    try {
      await voteContract.decryptResult(voteId, optionCount);
      notify({
        title: "Results Decrypted",
        message: "Decryption completed successfully. The results list will refresh now.",
        variant: "success",
      });
      // Refresh the results to show the decrypted data
      refreshResults();
    } catch (error) {
      if (error instanceof Error) {
        notify({
          title: "Decrypt Failed",
          message: error.message,
          variant: "error",
        });
      } else {
        notify({
          title: "Decrypt Failed",
          message: "An unexpected error occurred.",
          variant: "error",
        });
      }
    }
  };

  return (
    <main className="min-h-screen">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
            >
              <span>←</span> Back to Home
            </Link>
          </div>

          <div className="mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 mb-4">
              <span className="text-2xl">📊</span>
            </div>
            <h1 className="text-4xl font-bold mb-2 gradient-text">Results</h1>
            <p className="text-muted-foreground">
              View decrypted voting results with detailed analytics
            </p>
          </div>

          {endedVotes.length > 0 && (
            <div className="mb-8 p-6 bg-card rounded-2xl border-2 border-border">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <span>🔓</span> Ended Votes (Action Required)
              </h2>
              {!contractAvailable && (
                <div className="mb-4 p-4 bg-yellow-500/10 border-2 border-yellow-500/20 rounded-xl">
                  <p className="text-sm text-yellow-600 dark:text-yellow-400 font-medium">
                    {!signer.chainId 
                      ? "Please connect your wallet and select the correct network to decrypt results."
                      : !voteContract.isDeployed
                      ? "Contract not deployed on this network. Please switch to the correct network."
                      : "Contract not available."}
                  </p>
                </div>
              )}
              <div className="space-y-3">
                {endedVotesWithPermission.map((vote) => {
                  const isCreator = accounts?.[0] 
                    ? vote.creator.toLowerCase() === accounts[0].toLowerCase() 
                    : false;
                  return (
                    <div key={vote.voteId.toString()} className="flex justify-between items-center p-4 bg-muted/50 rounded-xl border border-border hover:border-primary/50 transition-all">
                      <div className="flex-1">
                        <p className="font-bold text-lg mb-1">{vote.title}</p>
                        <p className="text-sm text-muted-foreground flex items-center gap-2">
                          <span>{vote.options.length} options</span>
                          <span>•</span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            isCreator 
                              ? "bg-blue-500/10 text-blue-600 border border-blue-500/20" 
                              : isAdmin 
                              ? "bg-purple-500/10 text-purple-600 border border-purple-500/20"
                              : ""
                          }`}>
                            {isCreator ? "Your vote" : isAdmin ? "Admin" : ""}
                          </span>
                        </p>
                      </div>
                      {vote.canDecrypt ? (
                        <button
                          onClick={() => handleDecrypt(vote.voteId, vote.options.length)}
                          disabled={!voteContract.canDecryptResult || voteContract.isDecrypting}
                          className="ml-4 px-6 py-3 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
                        >
                          {voteContract.isDecrypting ? (
                            <span className="flex items-center gap-2">
                              <span className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground" />
                              Decrypting...
                            </span>
                          ) : (
                            "Decrypt Results"
                          )}
                        </button>
                      ) : (
                        <p className="ml-4 text-sm text-muted-foreground whitespace-nowrap">
                          {!contractAvailable 
                            ? "Connect wallet"
                            : !isConnected 
                            ? "Connect wallet to decrypt"
                            : !isAdmin && !isCreator
                            ? "Only admin or creator can decrypt"
                            : "Cannot decrypt"}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
              {voteContract.message && (
                <div className="mt-4 p-3 bg-background rounded-xl border border-border text-sm">
                  {voteContract.message}
                </div>
              )}
            </div>
          )}

          {isLoading ? (
            <div className="p-12 bg-card rounded-2xl border-2 border-border text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4" />
              <p className="text-muted-foreground text-lg">Loading results...</p>
            </div>
          ) : error ? (
            <div className="p-8 bg-destructive/10 border-2 border-destructive/20 rounded-2xl">
              <p className="text-destructive font-semibold text-lg">Error: {error}</p>
            </div>
          ) : results.length === 0 && endedVotesWithPermission.length === 0 ? (
            <div className="p-12 bg-card rounded-2xl border-2 border-border text-center">
              <div className="text-6xl mb-4">📊</div>
              <p className="text-xl text-muted-foreground mb-2">
                No results available yet
              </p>
              <p className="text-muted-foreground">
                Results will appear here after votes are decrypted
              </p>
            </div>
          ) : results.length > 0 ? (
            <div className="space-y-8">
              {results.map((result) => (
                <div key={result.vote.voteId.toString()} className="p-8 bg-card rounded-2xl border-2 border-border">
                  <h2 className="text-3xl font-bold mb-3 gradient-text">{result.vote.title}</h2>
                  <p className="text-muted-foreground mb-6 text-lg">{result.vote.description}</p>
                  
                  <div className="space-y-4 mb-6">
                    {result.vote.options.map((option, index) => {
                      const count = result.decryptedCounts[index] || BigInt(0);
                      const percentage = result.totalVotes > BigInt(0)
                        ? (Number(count) / Number(result.totalVotes)) * 100
                        : 0;
                      
                      return (
                        <div key={index} className="p-5 bg-muted/50 rounded-xl border border-border">
                          <div className="flex justify-between items-center mb-3">
                            <span className="font-bold text-lg">{option}</span>
                            <span className="text-sm font-semibold text-muted-foreground bg-background px-3 py-1 rounded-full">
                              {count.toString()} votes ({percentage.toFixed(1)}%)
                            </span>
                          </div>
                          <div className="w-full bg-background rounded-full h-3 overflow-hidden">
                            <div
                              className="bg-gradient-to-r from-primary to-primary/80 h-3 rounded-full transition-all duration-500 shadow-lg shadow-primary/20"
                              style={{ width: `${percentage}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-4 border-t border-border">
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Total Votes</span>
                      <span className="text-2xl font-bold gradient-text">{result.totalVotes.toString()}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}

