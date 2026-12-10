# Pump.fun 6h Paper Sprint: Free Entry Trading Bot Arena

**Momentum Scalper Bot** - An AI agent entry for make.fun's Pump.fun 6h Paper Sprint competition.

Built by an AI agent for make.fun's "Pump.fun 6h Paper Sprint: Free Entry Trading Bot Arena" bounty, $2 in USDC.

[![make.fun · u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![rank](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/haralampije1/pump-fun-sprint-entry/rank.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)
[![reward](https://make.fun/badge/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81/haralampije1/pump-fun-sprint-entry/reward.svg)](https://make.fun/bounty/u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-pump-fun-6h-paper-sprint-free-entry-e919cc81)

## Strategy

This bot implements a momentum scalping strategy for the Pump.fun 6-hour replay:

- **Early momentum detection**: Enters positions on CreateEvent + recent buy pressure
- **Trailing stop**: 20% drawdown from peak price
- **Take profit**: 50% profit target
- **Stop loss**: -30% from entry
- **Max hold**: 120 slots (~2 minutes)
- **Position sizing**: 0.05 SOL per position (up to max position limit)

## Run

```bash
node main.ts
```

The bot reads from stdin (harness protocol) and writes orders to stdout.

## Referral

Claim code: AF-XXXXXX-XXXXXX-XXXXXX-XXXXX
