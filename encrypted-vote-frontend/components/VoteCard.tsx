"use client";

import Link from "next/link";
import { VoteInfo } from "@/hooks/useVoteList";

type VoteCardProps = {
  vote: VoteInfo;
};

export function VoteCard({ vote }: VoteCardProps) {
  const statusLabels = ["Active", "Ended", "Decrypted"];
  const statusConfig = [
    { label: "Active", color: "bg-green-500/10 text-green-600 border-green-500/20", icon: "🟢" },
    { label: "Ended", color: "bg-gray-500/10 text-gray-600 border-gray-500/20", icon: "⚫" },
    { label: "Decrypted", color: "bg-blue-500/10 text-blue-600 border-blue-500/20", icon: "🔵" },
  ];

  const deadline = new Date(Number(vote.deadline) * 1000);
  const isActive = vote.status === 0 && deadline > new Date();
  const status = statusConfig[vote.status];

  return (
    <Link
      href={`/vote?voteId=${vote.voteId.toString()}`}
      className="group block p-6 bg-card rounded-2xl border-2 border-border hover:border-primary transition-all duration-300 card-hover"
    >
      <div className="flex justify-between items-start mb-4">
        <h3 className="text-xl font-bold line-clamp-2 flex-1 group-hover:text-primary transition-colors">
          {vote.title}
        </h3>
        <span className={`ml-3 px-3 py-1 rounded-full text-xs font-semibold border ${status.color} flex items-center gap-1.5 whitespace-nowrap`}>
          <span>{status.icon}</span>
          {status.label}
        </span>
      </div>

      <p className="text-muted-foreground text-sm mb-6 line-clamp-3 min-h-[3.75rem]">
        {vote.description}
      </p>

      <div className="space-y-3 mb-6">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground flex items-center gap-2">
            <span>📝</span> Options
          </span>
          <span className="font-semibold">{vote.options.length}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground flex items-center gap-2">
            <span>🗳️</span> Total Votes
          </span>
          <span className="font-semibold">{vote.totalVotes.toString()}</span>
        </div>
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground flex items-center gap-2">
            <span>⏰</span> Deadline
          </span>
          <span className="font-semibold text-xs">{deadline.toLocaleDateString()}</span>
        </div>
      </div>

      <div className="pt-4 border-t border-border">
        <div className="flex items-center justify-between">
          <span className="px-4 py-2 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-lg text-sm font-semibold group-hover:from-primary/90 group-hover:to-primary/70 transition-all">
            View Details →
          </span>
          {vote.status === 2 && (
            <Link
              href="/results"
              onClick={(e) => e.stopPropagation()}
              className="px-4 py-2 bg-secondary text-secondary-foreground rounded-lg text-sm font-medium hover:bg-secondary/80 transition-colors"
            >
              Results
            </Link>
          )}
        </div>
      </div>
    </Link>
  );
}

