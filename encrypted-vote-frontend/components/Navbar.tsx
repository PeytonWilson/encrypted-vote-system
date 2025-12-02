"use client";

import Link from "next/link";
import { useMetaMaskEthersSigner } from "@/hooks/metamask/useMetaMaskEthersSigner";
import { usePathname } from "next/navigation";

export function Navbar() {
  const signer = useMetaMaskEthersSigner();
  const { isConnected, connect, accounts, chainId } = signer;
  const pathname = usePathname();

  const navItems = [
    { href: "/", label: "Home" },
    { href: "/create-vote", label: "Create Vote" },
    { href: "/my-votes", label: "My Votes" },
    { href: "/results", label: "Results" },
  ];

  return (
    <nav className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4">
        <div className="flex h-16 items-center justify-between">
          <div className="flex items-center gap-8">
            <Link
              href="/"
              className="flex items-center gap-2 text-xl font-bold bg-gradient-to-r from-primary to-primary/60 bg-clip-text text-transparent"
            >
              <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-primary/60 flex items-center justify-center">
                <span className="text-primary-foreground font-bold text-sm">EV</span>
              </div>
              EncryptedVote
            </Link>
            <div className="hidden md:flex items-center gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                    pathname === item.href
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4">
            {isConnected ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-muted text-sm">
                  <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-muted-foreground">
                    {accounts?.[0]?.slice(0, 6)}...{accounts?.[0]?.slice(-4)}
                  </span>
                </div>
                {chainId && (
                  <div className="hidden sm:flex items-center px-3 py-1.5 rounded-lg bg-secondary text-sm text-secondary-foreground">
                    Chain: {chainId === 31337 ? "Local" : chainId}
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={connect}
                className="px-4 py-2 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-lg font-semibold hover:from-primary/90 hover:to-primary/70 transition-all shadow-lg shadow-primary/20 hover:shadow-xl hover:shadow-primary/30"
              >
                Connect Wallet
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}


