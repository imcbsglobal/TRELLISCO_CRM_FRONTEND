import { Link } from "react-router-dom";

const css = `
.lp { min-height: 100vh; display: flex; flex-direction: column; background: #f5f7fb; color: #1c2430;
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.lp-nav { display: flex; justify-content: space-between; align-items: center;
  max-width: 1100px; width: 100%; margin: 0 auto; padding: 20px 24px; box-sizing: border-box; }
.lp-brand { font-size: 20px; font-weight: 700; letter-spacing: -0.2px; color: #1c2430; text-decoration: none; }
.lp-brand span { color: #2557d6; }
.lp-btn { display: inline-block; padding: 10px 20px; border-radius: 8px; background: #2557d6; color: #fff;
  font-weight: 600; font-size: 15px; text-decoration: none; border: 1px solid #2557d6; }
.lp-btn:hover { background: #1d47b3; border-color: #1d47b3; }
.lp-btn:focus-visible { outline: 2px solid #2557d6; outline-offset: 2px; }
.lp-btn.lp-lg { padding: 13px 28px; font-size: 16px; }
.lp-hero { flex: 1; display: flex; flex-direction: column; justify-content: center; align-items: flex-start;
  max-width: 1100px; width: 100%; margin: 0 auto; padding: 24px 24px 72px; box-sizing: border-box; }
.lp-hero h1 { font-size: clamp(36px, 6vw, 64px); line-height: 1.08; letter-spacing: -1.5px; margin: 0 0 18px; max-width: 14ch; }
.lp-hero p { font-size: 18px; line-height: 1.55; color: #5b6676; margin: 0 0 32px; max-width: 46ch; }
.lp-foot { max-width: 1100px; width: 100%; margin: 0 auto; padding: 20px 24px; box-sizing: border-box;
  border-top: 1px solid #e1e6ee; color: #7a8494; font-size: 14px; }
`;

export default function LandingPage() {
  return (
    <div className="lp">
      <style>{css}</style>

      <header className="lp-nav">
        <Link to="/" className="lp-brand">Trellisco<span> CRM</span></Link>
        <Link to="/login" className="lp-btn">Sign in</Link>
      </header>

      <main className="lp-hero">
        <h1>Manage every organisation in one place.</h1>
        <p>
          Create organisations, control who has access, and keep everything
          under a single secure login.
        </p>
        <Link to="/login" className="lp-btn lp-lg">Sign in to continue</Link>
      </main>

      <footer className="lp-foot">© {new Date().getFullYear()} Trellisco CRM</footer>
    </div>
  );
}