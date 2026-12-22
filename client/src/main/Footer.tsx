import { FaFacebookF, FaInstagram, FaTiktok } from "react-icons/fa6";
import { SiLinktree } from "react-icons/si";
import { ImageBlock } from "../components/image_block/ImageBlock";
import "../style/common.css";
import "../style/footer.css";

const SPONSOR_MAILTO =
  "mailto:kiwiasian@gmail.com?subject=Sponsorship%20enquiry";

const SOCIAL_LINKS = [
  {
    href: "https://www.instagram.com/kiwiasianclub/?hl=en",
    label: "Instagram",
    Icon: FaInstagram,
  },
  {
    href: "https://www.facebook.com/kiwiasianclub",
    label: "Facebook",
    Icon: FaFacebookF,
  },
  {
    href: "https://www.tiktok.com/@kiwiasianclub?_r=1&_t=ZS-92szPPEDCNj",
    label: "TikTok",
    Icon: FaTiktok,
  },
  {
    href: "https://linktr.ee/kiwiasianclub",
    label: "Linktree",
    Icon: SiLinktree,
  },
];

const Footer = () => {
  return (
    <div className="footer-wrapper">
      <ImageBlock
        pageKey="footer"
        alt="Club mascot"
        style={{
          position: "absolute",
          width: "300px",
          top: "-150px",
          left: "90%",
          transform: "translateX(-50%) rotate(-15deg)",
          zIndex: 1,
        }}
        editable={true}
      />

      <footer className="footer">
        <div className="footer-content">
          <div className="footer-column">
            <h3>About</h3>
            <a href="/about">Our Team</a>
          </div>

          <div className="footer-column">
            <h3>Events</h3>
            <a href="/events">Upcoming Events</a>
            <a href="/events">Past Events</a>
          </div>

          <div className="footer-column">
            <h3>Sponsors</h3>
            <a href="/sponsors">Sponsorship Perks</a>
            <a href={SPONSOR_MAILTO}>Become a Sponsor</a>
          </div>

          <div className="footer-column footer-column-social">
            <h3>Connect With Us!</h3>
            <div className="footer-social-row">
              {SOCIAL_LINKS.map(({ href, label, Icon }) => (
                <a
                  aria-label={label}
                  className="footer-social-circle"
                  href={href}
                  key={label}
                  rel="noreferrer"
                  target="_blank"
                  title={label}
                >
                  <Icon aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <div className="footer-tagline">
            <p>
              <strong>You're part of the BEST club on campus.</strong>
            </p>
            <p>Kiwi Asian Club is a proud member of AESIR.</p>
          </div>
          <div
            className="footer-logo cursor-pointer"
            onClick={() => (window.location.href = "/")}
          >
            <ImageBlock pageKey="logo" alt="KAC Logo" editable={false} />
            <span>KAC</span>
          </div>
          <p>
            ©{" "}
            {new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0)}{" "}
            Kiwi Asian Club
          </p>
          <a className="footer-privacy-link" href="/privacy">
            Privacy Policy
          </a>
        </div>
      </footer>
    </div>
  );
};

export default Footer;
