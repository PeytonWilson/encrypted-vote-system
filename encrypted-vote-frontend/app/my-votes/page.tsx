"use client";

import { ethers } from "ethers";
import Link from "next/link";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useMyVotes } from "@/hooks/useMyVotes";
import { useVoteList } from "@/hooks/useVoteList";

export default function MyVotesPage() {
  const signer = useMetaMaskEthersSigner();
  const { isConnected, connect, accounts } = signer;
  const { voteRecords, isLoading: recordsLoading } = useMyVotes(
    accounts?.[0],
    signer.chainId,
    signer.ethersReadonlyProvider
  );
  const { votes, isLoading: votesLoading } = useVoteList(
    signer.chainId,
    signer.ethersReadonlyProvider
  );

  const myVotesWithDetails = voteRecords.map(record => {
    const vote = votes.find(v => v.voteId === record.voteId);
    return { record, vote };
  });

  if (!isConnected) {
    return (
      <main className="min-h-screen">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 mb-6">
              <span className="text-3xl">📋</span>
            </div>
            <h1 className="text-4xl font-bold mb-4 gradient-text">My Votes</h1>
            <p className="text-xl text-muted-foreground mb-8">
              Please connect your wallet to view your voting history
            </p>
            <button
              onClick={connect}
              className="px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 text-lg"
            >
              Connect Wallet
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-5xl mx-auto">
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
              <span className="text-2xl">📋</span>
            </div>
            <h1 className="text-4xl font-bold mb-2 gradient-text">My Votes</h1>
            <p className="text-muted-foreground">
              Your complete voting history and participation records
            </p>
          </div>

          {recordsLoading || votesLoading ? (
            <div className="p-12 bg-card rounded-2xl border-2 border-border text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4" />
              <p className="text-muted-foreground">Loading your votes...</p>
            </div>
          ) : myVotesWithDetails.length === 0 ? (
            <div className="p-12 bg-card rounded-2xl border-2 border-border text-center">
              <div className="text-6xl mb-4">📭</div>
              <p className="text-xl text-muted-foreground mb-4">
                You haven&apos;t voted yet
              </p>
              <p className="text-muted-foreground mb-6">
                Browse active votes to participate
              </p>
              <Link
                href="/"
                className="inline-block px-6 py-3 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20"
              >
                Browse Votes →
              </Link>
            </div>
          ) : (
            <div className="space-y-6">
              {myVotesWithDetails.map(({ record, vote }) => (
                <div key={record.voteId.toString()} className="p-6 bg-card rounded-2xl border-2 border-border hover:border-primary/50 transition-all card-hover">
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex-1">
                      <h3 className="text-xl font-bold mb-2">
                        {vote ? vote.title : `Vote #${record.voteId.toString()}`}
                      </h3>
                      {vote && (
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {vote.description}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/vote?voteId=${record.voteId.toString()}`}
                      className="ml-4 px-4 py-2 bg-primary/10 text-primary rounded-xl font-medium hover:bg-primary/20 transition-colors whitespace-nowrap"
                    >
                      View Details →
                    </Link>
                  </div>
                  <div className="flex flex-wrap gap-4 pt-4 border-t border-border">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-muted-foreground">⏰</span>
                      <span className="text-muted-foreground">Voted at:</span>
                      <span className="font-semibold">{new Date(Number(record.timestamp) * 1000).toLocaleString()}</span>
                    </div>
                    {record.txHash !== ethers.ZeroHash && (
                      <div className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">🔗</span>
                        <span className="text-muted-foreground">Tx:</span>
                        <span className="font-mono text-xs">{record.txHash.slice(0, 10)}...{record.txHash.slice(-8)}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

