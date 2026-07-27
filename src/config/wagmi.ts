/**
 * wagmi + RainbowKit Configuration
 * 
 * IMPORTANT: This app is FUJI-ONLY (Avalanche Testnet, Chain ID: 43113)
 * No other chains are supported. This is not a multi-chain application.
 */

import { getDefaultConfig } from '@rainbow-me/rainbowkit';
import { defineChain } from 'viem';
import SBTContract from '../contracts/SBT.json';
import AirdropContract from '../contracts/Airdrop.json';

/**
 * Avalanche Fuji Testnet - The ONLY supported chain
 */
export const avalancheFuji = defineChain({
  id: 43113,
  name: 'Avalanche Fuji',
  nativeCurrency: {
    decimals: 18,
    name: 'AVAX',
    symbol: 'AVAX',
  },
  rpcUrls: {
    default: {
      http: [
        process.env.NEXT_PUBLIC_RPC_URL || 'https://api.avax-test.network/ext/bc/C/rpc'
      ],
    },
  },
  blockExplorers: {
    default: {
      name: 'SnowTrace',
      url: 'https://testnet.snowtrace.io',
    },
  },
  testnet: true,
});

/**
 * Deployed contract addresses on Fuji Testnet
 */
export const SBT_ADDRESS = SBTContract.address as `0x${string}`;
export const AIRDROP_ADDRESS = AirdropContract.address as `0x${string}`;

/**
 * Contract ABIs for type-safe contract interactions
 */
export const SBT_ABI = SBTContract.abi;
export const AIRDROP_ABI = AirdropContract.abi;

/**
 * wagmi configuration with RainbowKit
 * Configured for Fuji Testnet only
 */
export const config = getDefaultConfig({
  appName: 'Human Gate',
  projectId: process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || '',
  chains: [avalancheFuji], // ONLY Fuji - no other chains
  ssr: true, // Enable server-side rendering support
});
