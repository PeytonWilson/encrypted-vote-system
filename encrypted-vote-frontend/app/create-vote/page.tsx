"use client";

import { useState } from "react";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { useFhevm } from "@/fhevm/useFhevm";
import { useInMemoryStorage } from "@/hooks/useInMemoryStorage";
import { useEncryptedVote } from "@/hooks/useEncryptedVote";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useNotify } from "@/components/NotificationProvider";

export default function CreateVotePage() {
  const router = useRouter();
  const { notify } = useNotify();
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

  const { isConnected, connect } = signer;
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [options, setOptions] = useState<string[]>(["", ""]);
  const [deadline, setDeadline] = useState("");

  const addOption = () => {
    if (options.length < 10) {
      setOptions([...options, ""]);
    }
  };

  const removeOption = (index: number) => {
    if (options.length > 2) {
      setOptions(options.filter((_, i) => i !== index));
    }
  };

  const updateOption = (index: number, value: string) => {
    const newOptions = [...options];
    newOptions[index] = value;
    setOptions(newOptions);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isConnected || !voteContract.canCreateVote) {
      notify({
        title: "Action Required",
        message: "Please connect your wallet and make sure the contract is deployed on the selected network.",
        variant: "info",
      });
      return;
    }

    const validOptions = options.filter(opt => opt.trim() !== "");
    if (validOptions.length < 2) {
      notify({
        title: "Validation Error",
        message: "Please provide at least 2 non-empty options.",
        variant: "error",
      });
      return;
    }

    try {
      const deadlineTimestamp = Math.floor(new Date(deadline).getTime() / 1000);
      
      const result = await voteContract.createVote(
        title.trim(),
        description.trim(),
        validOptions,
        0, // Single choice
        deadlineTimestamp,
        false, // Not whitelist
        []
      );

      if (result) {
        if (result.voteId) {
          router.push(`/vote/${result.voteId.toString()}`);
        } else {
          router.push("/");
        }
      }
    } catch (error) {
      if (error instanceof Error) {
        notify({
          title: "Create Vote Failed",
          message: error.message,
          variant: "error",
        });
      } else {
        notify({
          title: "Create Vote Failed",
          message: "An unexpected error occurred.",
          variant: "error",
        });
      }
    }
  };

  if (!isConnected) {
    return (
      <main className="min-h-screen">
        <div className="container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/10 mb-6">
              <span className="text-3xl">✨</span>
            </div>
            <h1 className="text-4xl font-bold mb-4 gradient-text">Create Vote</h1>
            <p className="text-xl text-muted-foreground mb-8">
              Please connect your wallet to create a new voting session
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
        <div className="max-w-3xl mx-auto">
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
              <span className="text-2xl">✨</span>
            </div>
            <h1 className="text-4xl font-bold mb-2 gradient-text">Create Vote</h1>
            <p className="text-muted-foreground">
              Start a new encrypted voting session. Your vote will be completely private.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="p-8 bg-card rounded-2xl border-2 border-border">
              <label className="block text-base font-semibold mb-3">
                Title *
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={100}
                placeholder="Enter vote title..."
                className="w-full px-4 py-3 border-2 border-border rounded-xl bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
              />
            </div>

            <div className="p-8 bg-card rounded-2xl border-2 border-border">
              <label className="block text-base font-semibold mb-3">
                Description *
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                maxLength={1000}
                rows={5}
                placeholder="Describe what this vote is about..."
                className="w-full px-4 py-3 border-2 border-border rounded-xl bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none resize-none"
              />
            </div>

            <div className="p-8 bg-card rounded-2xl border-2 border-border">
              <label className="block text-base font-semibold mb-4">
                Options * (2-10 options)
              </label>
              <div className="space-y-3">
                {options.map((option, index) => (
                  <div key={index} className="flex gap-3 items-center">
                    <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-semibold">
                      {index + 1}
                    </div>
                    <input
                      type="text"
                      value={option}
                      onChange={(e) => updateOption(index, e.target.value)}
                      required
                      maxLength={50}
                      placeholder={`Option ${index + 1}`}
                      className="flex-1 px-4 py-3 border-2 border-border rounded-xl bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
                    />
                    {options.length > 2 && (
                      <button
                        type="button"
                        onClick={() => removeOption(index)}
                        className="px-4 py-3 text-destructive hover:bg-destructive/10 rounded-xl font-medium transition-colors"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {options.length < 10 && (
                <button
                  type="button"
                  onClick={addOption}
                  className="mt-4 px-4 py-2 text-primary hover:bg-primary/10 rounded-xl font-medium transition-colors flex items-center gap-2"
                >
                  <span>+</span> Add Option
                </button>
              )}
            </div>

            <div className="p-8 bg-card rounded-2xl border-2 border-border">
              <label className="block text-base font-semibold mb-3">
                Deadline *
              </label>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                required
                min={new Date(Date.now() + 3600000).toISOString().slice(0, 16)}
                className="w-full px-4 py-3 border-2 border-border rounded-xl bg-background focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all outline-none"
              />
            </div>

            {voteContract.message && (
              <div className="p-4 bg-muted rounded-xl border border-border text-sm">
                {voteContract.message}
              </div>
            )}

            <button
              type="submit"
              disabled={!voteContract.canCreateVote || voteContract.isCreating}
              className="w-full px-8 py-4 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-xl font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-lg text-lg"
            >
              {voteContract.isCreating ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="inline-block animate-spin rounded-full h-4 w-4 border-b-2 border-primary-foreground" />
                  Creating Vote...
                </span>
              ) : (
                "Create Vote"
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

