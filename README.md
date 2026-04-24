# Land Registration System using Blockchain

A decentralized application (DApp) for land registration and transfer using blockchain technology.

## Technology Stack

- Frontend: React.js
- Backend: Node.js, Express.js
- Blockchain: Ethereum (Solidity)
- Development Framework: Hardhat
- Web3 Integration: ethers.js
- UI Framework: Material-UI

## Prerequisites

1. Node.js (v16 or higher)
2. npm (Node Package Manager)
3. MetaMask browser extension
4. Git

## Project Structure

```
project7/
├── client/                 # React frontend application
├── contracts/             # Smart contracts
├── scripts/              # Deployment scripts
├── test/                 # Smart contract tests
├── hardhat.config.js     # Hardhat configuration
└── package.json          # Project dependencies
```

## Features

- Land registration by government authority
- Land ownership transfer
- View land details and history
- Verify land ownership
- Smart contract based ownership records
- Secure and transparent transactions

## Installation

1. Install Node.js from https://nodejs.org/
2. Clone this repository
3. Install dependencies:
   ```bash
   # Install backend dependencies
   npm install

   # Install frontend dependencies
   cd client
   npm install
   ```

## Development Setup

1. Start local blockchain network:
   ```bash
   npx hardhat node
   ```

2. Deploy smart contracts:
   ```bash
   npx hardhat run scripts/deploy.js --network localhost
   ```

3. Start frontend development server:
   ```bash
   cd client
   npm start
   ```

4. Connect MetaMask to localhost:8545

## Security

- Smart contract security best practices implemented
- Role-based access control
- Data encryption for sensitive information
- Input validation and sanitization
