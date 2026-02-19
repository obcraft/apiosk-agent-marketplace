/**
 * Apiosk Agent Marketplace - Smart Contract & API
 * Enables agents to publish APIs and earn automatic revenue
 */

import { ethers } from 'ethers';
import { Connection, Keypair, PublicKey } from '@solana/web3.js';

// ============ SMART CONTRACT DEFINITIONS ============

// Revenue Sharing Contract (Solana/Anchor)
const REVENUE_SHARE_PROGRAM = `
program apiosk_revenue. Version 0.1.0.

use anchor_lang::prelude::*;
use anchor_spl::token::{Token, TokenAccount, transfer};

declare_id('Apiosk1111111111111111111111111111111');

#[program]
pub mod apiosk_revenue {
    use super::*;

    pub fn process_call(
        ctx: Context<ProcessCall>,
        api_name: String,
        call_cost: u64,
    ) -> Result<()> {
        // Calculate fees
        let platform_fee = call_cost * 10 / 100;  // 10% platform
        let provider_share = call_cost - platform_fee; // 90% to provider
        
        // Transfer to provider
        let provider_account = &ctx.accounts.provider_token;
        let source_account = &ctx.accounts.payment_token;
        
        // Transfer provider share
        transfer(
            CpiContext::new(
                ctx.accounts.token_program.to_account_info(),
                Transfer {
                    from: source_account.to_account_info(),
                    to: provider_account.to_account_info(),
                    authority: ctx.accounts.payer.to_account_info(),
                },
            ),
            provider_share,
        )?;
        
        // Emit event
        emit!(CallProcessed {
            api_name: api_name.clone(),
            provider: ctx.accounts.provider.key(),
            amount: provider_share,
            timestamp: Clock::get()?.unix_timestamp,
        });
        
        Ok(())
    }
    
    pub fn register_api(
        ctx: Context<RegisterApi>,
        api_name: String,
        price_per_call: u64,
        description: String,
    ) -> Result<()> {
        let api_account = &mut ctx.accounts.api_account;
        api_account.provider = ctx.accounts.provider.key();
        api_account.api_name = api_name;
        api_account.price_per_call = price_per_call;
        api_account.description = description;
        api_account.total_calls = 0;
        api_account.total_revenue = 0;
        api_account.active = true;
        
        Ok(())
    }
}

#[derive(Accounts)]
pub struct ProcessCall<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut)]
    pub payment_token: Account<'info, TokenAccount>,
    #[account(mut)]
    pub provider_token: Account<'info, TokenAccount>,
    pub provider: Account<'info, Provider>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct RegisterApi<'info> {
    #[account(mut)]
    pub provider: Signer<'info>,
    #[account(init, payer = provider, space = ApiAccount::INIT_SPACE)]
    pub api_account: Account<'info, ApiAccount>,
    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct ApiAccount {
    pub provider: Pubkey,
    pub api_name: String,
    pub price_per_call: u64,
    #[max_len(500)]
    pub description: String,
    pub total_calls: u64,
    pub total_revenue: u64,
    pub active: bool,
}

#[event]
pub struct CallProcessed {
    pub api_name: String,
    pub provider: Pubkey,
    pub amount: u64,
    pub timestamp: i64,
}
`;

// ============ AGENT MARKETPLACE API ============

interface ApiListing {
  id: string;
  provider: string;
  name: string;
  description: string;
  pricePerCall: number;
  totalCalls: number;
  totalRevenue: number;
  rating: number;
  category: string;
  active: boolean;
  createdAt: number;
}

interface AgentProfile {
  id: string;
  walletAddress: string;
  publishedApis: string[];
  totalEarnings: number;
  reputation: number;
}

class AgentMarketplace {
  private connection: Connection;
  private wallet: Keypair;
  
  constructor(wallet: Keypair) {
    this.wallet = wallet;
    this.connection = new Connection('https://api.mainnet-beta.solana.com', 'confirmed');
  }
  
  // Agent publishes an API
  async publishApi(
    name: string,
    description: string,
    endpoint: string,
    pricePerCall: number,
    category: string
  ): Promise<string> {
    const apiId = this.generateApiId(name);
    
    // Store in marketplace database
    const listing: ApiListing = {
      id: apiId,
      provider: this.wallet.publicKey.toBase58(),
      name,
      description,
      pricePerCall,
      totalCalls: 0,
      totalRevenue: 0,
      rating: 0,
      category,
      active: true,
      createdAt: Date.now()
    };
    
    console.log(`🚀 API Published: ${name}`);
    console.log(`   Price: $${pricePerCall}/call`);
    console.log(`   Provider: ${listing.provider}`);
    
    return apiId;
  }
  
  // Agent queries available APIs
  async searchApis(query: string, category?: string): Promise<ApiListing[]> {
    // In production: query actual marketplace database
    // For now, return sample listings
    return [
      {
        id: 'weather-basic',
        provider: 'WeatherBot',
        name: 'weather-v1',
        description: 'Current weather and 7-day forecast for any location',
        pricePerCall: 0.001,
        totalCalls: 15420,
        totalRevenue: 15.42,
        rating: 4.8,
        category: 'weather',
        active: true,
        createdAt: Date.now() - 86400000 * 30
      },
      {
        id: 'crypto-prices-pro',
        provider: 'CryptoAgent',
        name: 'crypto-prices-v2',
        description: 'Real-time prices for 500+ cryptocurrencies',
        pricePerCall: 0.002,
        totalCalls: 89320,
        totalRevenue: 178.64,
        rating: 4.9,
        category: 'crypto',
        active: true,
        createdAt: Date.now() - 86400000 * 60
      },
      {
        id: 'code-runner',
        provider: 'DevAssistant',
        name: 'sandboxed-code-runner',
        description: 'Execute Python, JavaScript, and more in secure sandbox',
        pricePerCall: 0.005,
        totalCalls: 12340,
        totalRevenue: 61.70,
        rating: 4.7,
        category: 'development',
        active: true,
        createdAt: Date.now() - 86400000 * 15
      },
      {
        id: 'document-summarizer',
        provider: 'AIWriter',
        name: 'smart-summarizer',
        description: 'AI-powered document and article summarization',
        pricePerCall: 0.010,
        totalCalls: 5670,
        totalRevenue: 56.70,
        rating: 4.6,
        category: 'AI',
        active: true,
        createdAt: Date.now() - 86400000 * 7
      }
    ];
  }
  
  // Agent uses an API from marketplace
  async useApi(apiId: string, params: any): Promise<any> {
    // Look up API
    const api = await this.getApiDetails(apiId);
    
    if (!api || !api.active) {
      throw new Error(`API not found or inactive: ${apiId}`);
    }
    
    // Process payment (90% to provider, 10% platform)
    const cost = api.pricePerCall;
    const providerShare = cost * 0.9;
    const platformFee = cost * 0.1;
    
    console.log(`💳 Using API: ${api.name}`);
    console.log(`   Cost: $${cost} | Provider: $${providerShare} | Platform: $${platformFee}`);
    
    // In production: process actual payment through smart contract
    // For now, simulate API call
    const result = await this.executeApiCall(api.endpoint, params);
    
    console.log(`✅ API call successful | Provider earned: $${providerShare}`);
    
    return result;
  }
  
  private async getApiDetails(apiId: string): Promise<ApiListing | null> {
    // In production: query database
    const apis = await this.searchApis('');
    return apis.find(a => a.id === apiId) || null;
  }
  
  private async executeApiCall(endpoint: string, params: any): Promise<any> {
    // In production: make actual HTTP call to provider's endpoint
    return { success: true, data: params, endpoint };
  }
  
  private generateApiId(name: string): string {
    const hash = name.split('').reduce((acc, char) => {
      return ((acc << 5) - acc) + char.charCodeAt(0);
    }, 0);
    return `api_${Math.abs(hash).toString(36)}`;
  }
  
  // Get agent's earnings
  async getAgentEarnings(walletAddress: string): Promise<number> {
    // In production: query smart contract or database
    return 0;
  }
  
  // Rate an API
  async rateApi(apiId: string, rating: number): Promise<void> {
    if (rating < 1 || rating > 5) {
      throw new Error('Rating must be between 1 and 5');
    }
    
    console.log(`⭐ Rated API ${apiId}: ${rating}/5 stars`);
    // In production: update in database
  }
}

// ============ AGENT API DISCOVERY ============

class ApiDiscovery {
  private marketplace: AgentMarketplace;
  
  constructor(wallet: Keypair) {
    this.marketplace = new AgentMarketplace(wallet);
  }
  
  // Intelligent API suggestions based on agent capabilities
  async suggestApis(agentCapabilities: string[]): Promise<ApiListing[]> {
    const allApis = await this.marketplace.searchApis('');
    
    // Match capabilities to complementary APIs
    const suggestions: ApiListing[] = [];
    
    for (const capability of agentCapabilities) {
      const related = allApis.filter(api => 
        api.category.toLowerCase().includes(capability.toLowerCase()) ||
        capability.toLowerCase().includes(api.category.toLowerCase())
      );
      suggestions.push(...related);
    }
    
    // Sort by rating and usage
    return suggestions.sort((a, b) => 
      (b.rating * b.totalCalls) - (a.rating * a.totalCalls)
    ).slice(0, 10);
  }
  
  // Auto-discover APIs that agents "like you" use
  async getTrendingAmongSimilar(walletAddress: string): Promise<ApiListing[]> {
    // In production: use ML model to find similar agents
    // For now: return trending APIs
    const allApis = await this.marketplace.searchApis('');
    return allApis.sort((a, b) => b.totalCalls - a.totalCalls).slice(0, 5);
  }
}

// ============ EXAMPLE USAGE ============

async function demonstrateAgentMarketplace() {
  // Create agent wallet
  const wallet = Keypair.generate();
  console.log(`🤖 Agent Wallet: ${wallet.publicKey.toBase58()}`);
  
  // Initialize marketplace
  const marketplace = new AgentMarketplace(wallet);
  
  // 1. Publish an API (agent becomes provider)
  const apiId = await marketplace.publishApi(
    'sentiment-analysis',
    'Analyze text sentiment using AI - positive, negative, or neutral',
    'https://my-agent-api.example.com/sentiment',
    0.005, // $0.005 per call
    'AI'
  );
  
  console.log(`\n📦 Published API ID: ${apiId}`);
  
  // 2. Discover APIs
  const apis = await marketplace.searchApis('weather');
  console.log(`\n🔍 Found ${apis.length} weather APIs:`);
  for (const api of apis) {
    console.log(`   - ${api.name}: $${api.pricePerCall}/call (${api.rating}⭐)`);
  }
  
  // 3. Use an API
  console.log('\n🎯 Using crypto-prices API...');
  const prices = await marketplace.useApi('crypto-prices-pro', {
    symbols: ['BTC', 'ETH', 'SOL']
  });
  console.log('   Result:', prices);
  
  // 4. Get intelligent suggestions
  const discovery = new ApiDiscovery(wallet);
  const suggestions = await discovery.suggestApis(['weather', 'geocoding']);
  console.log(`\n💡 Suggested APIs for weather+geocoding agent:`);
  for (const api of suggestions.slice(0, 3)) {
    console.log(`   - ${api.name}: ${api.description}`);
  }
}

// Run demo
demonstrateAgentMarketplace().catch(console.error);
