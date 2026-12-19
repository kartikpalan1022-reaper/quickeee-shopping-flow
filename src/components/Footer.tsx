import Link from "next/link";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-grid">
        <div className="footer-brand">
          <p className="footer-logo">
            GULLY <span>GRAVITY</span>
          </p>
          <p className="footer-blurb">
            Streetwear from the lanes. In-house drops, curated icons and a mock
            checkout built for the Quickeee engineering assignment.
          </p>
          <p className="footer-note">
            All payments are fully mocked. No real money moves here.
          </p>
        </div>

        <nav className="footer-links" aria-label="Footer navigation">
          <div>
            <p className="footer-heading">Shop</p>
            <Link href="/">The rack</Link>
            <Link href="/coupons">Coupon docket</Link>
            <Link href="/bag">Your bag</Link>
          </div>
          <div>
            <p className="footer-heading">Fine print</p>
            <span>Free delivery above ₹999</span>
            <span>₹49 delivery below ₹999</span>
            <span>COD under ₹5,000 only</span>
          </div>
        </nav>
      </div>

      <div className="container footer-bottom">
        <p>© 2026 GULLY GRAVITY · A MOCK STOREFRONT</p>
        <p>DROP 01 · MADE FOR THE LANES</p>
      </div>
    </footer>
  );
}
