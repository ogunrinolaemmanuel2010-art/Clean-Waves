import "../components/Footer.css";

export const Footer = () => {
  return (
    <footer className="footer" id="footer">
    <div>
        <h2 className="footer__title">
        CONTACT US<span className="footer__cursor">_</span>
      </h2>

      <p className="footer__item">
        <span className="footer__label">PH:</span>
        <a href="">+234 7018199760</a>
      </p>
      <p className="footer__item">
        <span className="footer__label">LOC:</span>
        <span className="footer__value">Lagos, Nigeria.</span>
      </p>

      <h3 className="footer__copy">© 2026 CLEAN WAVES. ALL RIGHTS RESERVED.</h3>
    </div>

    <div>
      <img width={80} src="./brandLogo.png" alt="" />
    </div>
        </footer>
  );
};