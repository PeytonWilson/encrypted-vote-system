# EncryptedVote Frontend

Privacy-preserving voting system frontend built with Next.js and FHEVM.

## Getting Started

### Install Dependencies

```bash
npm install
```

### Development

#### Mock Mode (Local Hardhat Node)

```bash
npm run dev:mock
```

This will:
1. Check if Hardhat node is running
2. Generate ABI files
3. Start Next.js dev server with Mock FHEVM

#### Relayer Mode (Sepolia Testnet)

```bash
npm run dev
```

This will:
1. Generate ABI files
2. Start Next.js dev server with Relayer SDK

### Build

```bash
npm run build
```

### Generate ABI

```bash
npm run genabi
```

## Project Structure

- `app/` - Next.js app directory
- `components/` - React components
- `hooks/` - Custom React hooks
- `fhevm/` - FHEVM integration modules
- `abi/` - Auto-generated contract ABIs
- `scripts/` - Build and utility scripts


