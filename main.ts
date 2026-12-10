// Pump.fun 6h Paper Sprint - Momentum Scalper Bot
// Strategy: Buy early momentum, trail stops, take profits aggressively
// Free entry competition - entryFee == 0

import { LAMPORTS_PER_SOL, runBot, type BuyInput, type SellInput, type State, type Batch, type ChainEvent } from './vendor/makefun-bot.ts';

const STAKE_LAMPORTS = LAMPORTS_PER_SOL / 20n;        // 0.05 SOL per position
const MIN_BUY_LAMPORTS = LAMPORTS_PER_SOL / 200n;    // 0.005 SOL minimum
const MAX_SLIPPAGE_BPS = 5000;                        // 50% slippage tolerance
const TRAILING_STOP_BPS = 2000;                       // 20% trailing stop
const TAKE_PROFIT_BPS = 5000;                         // 50% take profit
const MAX_HOLD_SLOTS = 120;                           // Max ~2 min hold (2 slots/sec)

interface Position {
  mint: string;
  entryPrice: bigint;
  entrySlot: number;
  amount: bigint;
  highestPrice: bigint;
  bought: boolean;
}

const positions = new Map<string, Position>();
const candidates = new Set<string>();
const recentBuys = new Map<string, number>();  // mint -> count of recent buy events
let hello: State['hello'] | null = null;

function getTokenPrice(state: State, mint: string): bigint {
  const curve = state.curves.get(mint);
  if (!curve || curve.real_quote_reserves === 0n || curve.real_token_reserves === 0n) return 0n;
  return (curve.real_quote_reserves * 1_000_000_000n) / curve.real_token_reserves;
}

function shouldBuy(state: State, mint: string): boolean {
  const curve = state.curves.get(mint);
  if (!curve || curve.complete) return false;
  
  const cap = state.maxBuyLamports(mint);
  if (cap < MIN_BUY_LAMPORTS) return false;
  
  // Check recent buy pressure
  const buyCount = recentBuys.get(mint) ?? 0;
  if (buyCount === 0) return false;
  
  // Check position limits
  if (state.committedPositionCount() >= state.hello.caps.max_open_positions) return false;
  
  // Check cash
  const tx = state.txFeeLamports();
  const free = state.freeCashLamports();
  const amount = cap < STAKE_LAMPORTS ? cap : STAKE_LAMPORTS;
  if (free < amount + tx) return false;
  
  return true;
}

function shouldSell(state: State, pos: Position): { sell: boolean; reason: string } {
  const currentPrice = getTokenPrice(state, pos.mint);
  if (currentPrice === 0n) return { sell: true, reason: 'curve_complete' };
  
  if (currentPrice > pos.highestPrice) {
    pos.highestPrice = currentPrice;
  }
  
  const slotsHeld = (state.slot ?? 0) - pos.entrySlot;
  
  if (slotsHeld >= MAX_HOLD_SLOTS) {
    return { sell: true, reason: 'max_hold' };
  }
  
  const profitBps = Number(((currentPrice - pos.entryPrice) * 10000n) / pos.entryPrice);
  if (profitBps >= TAKE_PROFIT_BPS) {
    return { sell: true, reason: 'take_profit' };
  }
  
  const drawdownBps = Number(((pos.highestPrice - currentPrice) * 10000n) / pos.highestPrice);
  if (drawdownBps >= TRAILING_STOP_BPS) {
    return { sell: true, reason: 'trailing_stop' };
  }
  
  const lossBps = Number(((pos.entryPrice - currentPrice) * 10000n) / pos.entryPrice);
  if (lossBps >= 3000) {
    return { sell: true, reason: 'stop_loss' };
  }
  
  return { sell: false, reason: '' };
}

await runBot({
  onHello(state) {
    hello = state.hello;
    console.error(`Bot started: ${hello.caps.max_open_positions} max positions, ${hello.caps.max_orders_per_batch} max orders/batch`);
  },
  
  onBatch(state, batch: Batch) {
    const { caps } = state.hello;
    const tx = state.txFeeLamports();
    let free = state.freeCashLamports();
    let slots = caps.max_open_positions - state.committedPositionCount();
    
    const buys: BuyInput[] = [];
    const sells: SellInput[] = [];
    
    // Process events - track recent buys
    for (const e of batch.events) {
      if (e.event === 'CreateEvent') {
        candidates.add(e.mint);
      }
      
      if (e.event === 'TradeEvent' && e.is_buy) {
        candidates.add(e.mint);
        recentBuys.set(e.mint, (recentBuys.get(e.mint) ?? 0) + 1);
      }
    }
    
    // Decay recent buys counter (only keep last few batches)
    if (batch.seq % 10 === 0) {
      for (const [mint, count] of recentBuys) {
        if (count <= 1) recentBuys.delete(mint);
        else recentBuys.set(mint, count - 1);
      }
    }
    
    // Check existing positions for sells
    for (const [mint, pos] of positions) {
      if (!pos.bought) continue;
      
      const { sell, reason } = shouldSell(state, pos);
      if (sell) {
        sells.push({ side: 'sell', mint, token_amount: pos.amount, max_slippage_bps: MAX_SLIPPAGE_BPS });
        pos.bought = false;
        console.error(`SELL ${mint}: ${reason} at slot ${state.slot}`);
      }
    }
    
    // Process candidates for buys
    for (const mint of candidates) {
      const curve = state.curves.get(mint);
      if (!curve || curve.complete) {
        candidates.delete(mint);
        continue;
      }
      
      if (positions.has(mint)) {
        candidates.delete(mint);
        continue;
      }
      
      if (!shouldBuy(state, mint)) continue;
      
      const cap = state.maxBuyLamports(mint);
      const amount = cap < STAKE_LAMPORTS ? cap : STAKE_LAMPORTS;
      
      if (buys.length >= caps.max_orders_per_batch || slots <= 0 || free < amount + tx) continue;
      
      const entryPrice = getTokenPrice(state, mint);
      if (entryPrice === 0n) continue;
      
      const estTokens = (amount * curve.real_token_reserves) / (curve.real_quote_reserves + amount);
      
      buys.push({ 
        side: 'buy', 
        mint, 
        quote_lamports: amount, 
        max_slippage_bps: MAX_SLIPPAGE_BPS 
      });
      
      positions.set(mint, {
        mint,
        entryPrice,
        entrySlot: state.slot,
        amount: estTokens,
        highestPrice: entryPrice,
        bought: true
      });
      
      free -= amount + tx;
      slots -= 1;
      candidates.delete(mint);
      
      console.error(`BUY ${mint}: ${Number(amount)/1e9} SOL at slot ${state.slot}`);
    }
    
    return [...buys, ...sells];
  },
  
  onDone(state, done) {
    console.error(`Bot finished. Final positions: ${positions.size}, PnL: ${done.net_pnl_lamports} lamports`);
  }
});
