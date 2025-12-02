"use client";

import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useVoteList } from "@/hooks/useVoteList";
import { VoteCard } from "@/components/VoteCard";
import Link from "next/link";

export default function Home() {
  const signer = useMetaMaskEthersSigner();
  const { isConnected, accounts } = signer;
  const { votes, isLoading, error } = useVoteList(signer.chainId, signer.ethersReadonlyProvider);
  
  const activeVotes = votes.filter(v => v.status === 0);

  return (
    <main className="min-h-screen">
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-7xl mx-auto">
          {/* Hero Section */}
          <div className="text-center mb-16">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary to-primary/60 mb-6 shadow-lg shadow-primary/20">
              <span className="text-3xl">🗳️</span>
            </div>
            <h1 className="text-5xl md:text-6xl font-bold mb-4 gradient-text">
              EncryptedVote
            </h1>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Privacy-preserving voting system powered by FHEVM. Vote with complete anonymity and verifiable results.
            </p>
          </div>

          {/* Quick Actions */}
          <div className="grid gap-6 md:grid-cols-3 mb-16">
            <Link
              href="/create-vote"
              className="group p-8 bg-card rounded-2xl border-2 border-border hover:border-primary transition-all duration-300 card-hover"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <span className="text-2xl">✨</span>
              </div>
              <h2 className="text-2xl font-bold mb-2">Create Vote</h2>
              <p className="text-muted-foreground">
                Start a new encrypted voting session. Anyone can create votes.
              </p>
            </Link>

            <Link
              href="/my-votes"
              className="group p-8 bg-card rounded-2xl border-2 border-border hover:border-primary transition-all duration-300 card-hover"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <span className="text-2xl">📋</span>
              </div>
              <h2 className="text-2xl font-bold mb-2">My Votes</h2>
              <p className="text-muted-foreground">
                View your complete voting history and participation records.
              </p>
            </Link>

            <Link
              href="/results"
              className="group p-8 bg-card rounded-2xl border-2 border-border hover:border-primary transition-all duration-300 card-hover"
            >
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <span className="text-2xl">📊</span>
              </div>
              <h2 className="text-2xl font-bold mb-2">Results</h2>
              <p className="text-muted-foreground">
                Explore decrypted voting results with detailed analytics.
              </p>
            </Link>
          </div>

          {/* Active Votes Section */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-3xl font-bold">Active Votes</h2>
              <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-muted text-sm">
                <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                <span className="text-muted-foreground">{activeVotes.length} active</span>
              </div>
            </div>

            {isLoading ? (
              <div className="p-12 bg-card rounded-2xl border text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4" />
                <p className="text-muted-foreground">Loading votes...</p>
              </div>
            ) : error ? (
              <div className="p-8 bg-destructive/10 border-2 border-destructive/20 rounded-2xl">
                <p className="text-destructive font-medium">Error: {error}</p>
              </div>
            ) : activeVotes.length === 0 ? (
              <div className="p-12 bg-card rounded-2xl border text-center">
                <div className="text-6xl mb-4">📭</div>
                <p className="text-xl text-muted-foreground mb-4">
                  No active votes yet
                </p>
                <Link
                  href="/create-vote"
                  className="inline-block px-6 py-3 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-lg font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20"
                >
                  Create Your First Vote
                </Link>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {activeVotes.map((vote) => (
                  <VoteCard key={vote.voteId.toString()} vote={vote} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

