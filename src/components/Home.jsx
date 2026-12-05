import "./Home.css"
export const Home = () => {
  function handleScrollToDrop(e) {
    e.preventDefault();
    const target = document.getElementById("collections");
    if (target) {
      target.scrollIntoView({ behaviour: "smooth", block: "start" })

    }

  }

  function handleScrollToFooter(e) {
    e.preventDefault();
    const footer = document.getElementById("footer");
    if (!footer) return;

    const navOffset = window.innerWidth <= 860 ? 96 : 88;
    const targetY =
      footer.getBoundingClientRect().top + window.scrollY - navOffset;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (prefersReduced) {
      window.scrollTo(0, targetY);
      return;
    }

    const startY = window.scrollY;
    const distance = targetY - startY;
    const duration = 700;
    let startTime = null;

    function easeInOutCubic(t) {
      return t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2;
    }

    function step(timestamp) {
      if (!startTime) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(elapsed / duration, 1);
      window.scrollTo(0, startY + distance * easeInOutCubic(progress));

      if (elapsed < duration) {
        requestAnimationFrame(step);
      }
    }

    requestAnimationFrame(step);
  }
  return (
    <main className="landing">
      {/* ============================ HERO ============================ */}
      <section className="hero" aria-labelledby="hero-title">
        <div className="hero__inner">
          <div className="hero__copy">
            <p className="hero__pill">
              New drop is live
              <span className="hero__pill-dot" aria-hidden="true"></span>
            </p>

            <h1 id="hero-title" className="hero__title">
              <span className="hero__line">FIT TO RIDE</span>
              <span className="hero__line">THE WAVES! </span>
            </h1>

            <p className="hero__lead">
              CLEAN WAVES makes heavyweight tees, hoodies and caps in small batches.
              When a piece sells out, it doesn't come back.
            </p>

            <div className="hero__actions">
              <a href="#collections" className="landingbtn__solid" onClick={handleScrollToDrop}>Shop the new drop</a>
              <a href="#footer" className="landingbtn__ghost" onClick={handleScrollToFooter} >About Us </a>          </div>
          </div>    

        </div>
      </section>
      
    </main>
  );
}