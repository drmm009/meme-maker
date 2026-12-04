// The foot of Home (siteFooter.css): the name, and links to the Privacy Policy, Terms of Use, the report
// form and the support address, always visible. Google's brand check for the sign-in screen requires a
// homepage that links its privacy policy where anyone can see it (the sign-in sheet's links aren't
// enough: they sit behind a tap). The pages are plain pages of their own (public/privacy, terms,
// report), opened beside the app.
import './siteFooter.css';

export default function SiteFooter() {
  return (
    <footer className="site-footer" aria-label="About MemeLime">
      <p className="site-footer-name">MemeLime · free meme maker</p>
      <nav className="site-footer-links" aria-label="Legal and support">
        <a href="./privacy/" target="_blank" rel="noopener">
          Privacy Policy
        </a>
        <a href="./terms/" target="_blank" rel="noopener">
          Terms of Use
        </a>
        <a href="./report/" target="_blank" rel="noopener">
          Report a template
        </a>
        <a href="mailto:support@memelime.com">support@memelime.com</a>
      </nav>
    </footer>
  );
}
