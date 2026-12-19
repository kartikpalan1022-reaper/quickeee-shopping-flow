const TICKER_ITEMS = [
  "DROP 01 IS LIVE",
  "FREE DELIVERY ABOVE ₹999",
  "MOCK CHECKOUT · NO REAL MONEY",
  "15 PIECES · ZERO BORING LANES",
  "COUPONS UP TO ₹500 OFF",
];

function TickerGroup() {
  return (
    <div className="ticker-group">
      {TICKER_ITEMS.map((item) => (
        <span className="ticker-item" key={item}>
          <span className="ticker-star" aria-hidden="true">
            ✦
          </span>
          {item}
        </span>
      ))}
    </div>
  );
}

export function Ticker() {
  return (
    <div
      className="ticker"
      aria-label="Drop 01 is live. Free delivery above ₹999. Mock checkout, no real money. Coupons up to ₹500 off."
    >
      <div className="ticker-track" aria-hidden="true">
        <TickerGroup />
        <TickerGroup />
      </div>
    </div>
  );
}
