# Encrypted Vote System

A privacy-preserving voting system built with FHEVM (Fully Homomorphic Encryption Virtual Machine) technology. This project enables secure, encrypted voting on the blockchain while maintaining voter privacy.

## Project Structure

- `fhevm-hardhat-template/` - Smart contracts and Hardhat configuration
- `encrypted-vote-frontend/` - Next.js frontend application

## Features

- **Encrypted Voting**: Votes are encrypted using FHEVM before being submitted to the blockchain
- **Privacy-Preserving**: Vote contents remain encrypted throughout the voting process
- **Decentralized**: Built on Ethereum-compatible networks (Sepolia testnet and local Hardhat node)
- **User-Friendly**: Modern web interface with wallet integration

## Getting Started

### Prerequisites

- Node.js 20 or higher
- npm or yarn
- MetaMask or compatible Web3 wallet

### Smart Contracts

Navigate to `fhevm-hardhat-template/`:

```bash
cd fhevm-hardhat-template
npm install
npx hardhat compile
npx hardhat test
```

### Frontend

Navigate to `encrypted-vote-frontend/`:

```bash
cd encrypted-vote-frontend
npm install
npm run dev:mock  # For local development with Hardhat
npm run dev       # For Sepolia testnet
```

## Development

### Local Development (Mock Mode)

1. Start Hardhat node: `npx hardhat node`
2. Deploy contracts: `npx hardhat deploy --network localhost`
3. Start frontend: `npm run dev:mock`

### Testnet Deployment

1. Set environment variables in Hardhat
2. Deploy contracts: `npx hardhat deploy --network sepolia`
3. Start frontend: `npm run dev`

## License

See LICENSE file in `fhevm-hardhat-template/` directory.

