import VoteDetailsClient from "./VoteDetailsClient";
import { Suspense } from "react";

export default function VotePage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen">
          <div className="container mx-auto px-4 py-12">
            <div className="max-w-2xl mx-auto text-center">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-primary mb-4" />
              <p className="text-muted-foreground text-lg">Loading...</p>
            </div>
          </div>
        </main>
      }
    >
      <VoteDetailsClient />
    </Suspense>
  );
}

