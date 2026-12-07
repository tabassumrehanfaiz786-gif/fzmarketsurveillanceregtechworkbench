# Live liquidity heatmap
- [x] Connect synchronized Binance depth and live trades with reconnect handling.
- [x] Render emerald liquidity history, live price, and red wall levels.
- [x] Verify order-book rules and live desktop/mobile flow.

# Instant candles and trade visibility
- [x] Populate charts immediately after loading and add Binance candle fallbacks.
- [x] Open on 15m candles with the current or latest paper trade above the chart.
- [x] Verify chart loading and trade visibility on mobile and desktop.

# AI trade coach and alerts
- [x] Finish sign-in, saved trade synchronization, and AI coach controls.
- [x] Enable live entry, partial-exit, and closing alerts with sound control.
- [x] Verify replay-safe alerts and sync lifecycle tests, desktop/mobile controls, and a real AI response (18 tests pass).
- [ ] Verify saving trades and reading back a personalized report while signed in — blocked until the first account signs up.

# Dual live Bookmap
- [x] Build synchronized Spot/Perpetual depth, executions, CVD, and liquidations with bounded histories.
- [ ] Match the reference layout and macro price range with honest depth coverage indicators.
- [ ] Test market calculations and verify live desktop/mobile controls.

# Iceberg absorption visualizer
- [ ] Add live bid/ask absorption meters and moving price chart with horizontal estimated iceberg levels.
- [ ] Preserve detector filters and session log; add opt-in deduplicated heavy-absorption sound.
- [ ] Run detector and display-logic tests and verify live desktop/mobile views.
# OTC & stealth desk
- [x] Pure desk engine with tests, /desk page with sweep vs RFQ vs iceberg slicer and LIS card.
- Hawkes 10k strategy mode (done)
- [x] VPIN, entry slippage model, GPT-6.1 Terra coach, /compliance regulatory mapping

# Market surveillance blueprint
- [ ] Connect live public market feeds to the three research engines and show all ten typology assessments.
- [ ] Extend the background scan to save triggered aggregate indicators and configure its managed once-per-minute schedule.
- [ ] Verify metric persistence, unauthorized endpoint rejection, tests, and current build.
