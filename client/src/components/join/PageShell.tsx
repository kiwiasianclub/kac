import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getImageByTag, peekImageByTag } from "../../api/imageApi";
import { ImageBlock } from "../image_block/ImageBlock";
import kacoSilhouette from "../../images/kaco-silhouette.png";
import "../../style/join.css";

// The picture behind the page. It has its own spot in the admin Images tab and
// uses the mascot background until one is added.
const JoinBackground = () => {
  const [tag, setTag] = useState(() => {
    const known = peekImageByTag<{ signedUrl?: string | null }>("join-bg");
    return known === null || known.signedUrl ? "join-bg" : "mascot-bg";
  });

  useEffect(() => {
    let active = true;
    getImageByTag("join-bg")
      .then((data) => {
        if (active) setTag(data?.signedUrl ? "join-bg" : "mascot-bg");
      })
      .catch(() => {
        if (active) setTag("mascot-bg");
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="join-background" aria-hidden="true">
      <ImageBlock
        key={tag}
        pageKey={tag}
        fallbackSrc={kacoSilhouette}
        alt=""
        style={{ width: "100vw", height: "auto" }}
        editable={false}
      />
    </div>
  );
};

export const PageShell = ({
  title,
  subtitle,
  children,
  logout,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  // Shows "Log out" in place of the Home link.
  logout?: () => void;
}) => (
  <div className="join-page">
    <JoinBackground />
    <header className="join-banner">
      {logout ? (
        <button type="button" className="join-home" onClick={logout}>
          <ArrowLeft aria-hidden="true" size={18} />
          Log out
        </button>
      ) : (
        <Link className="join-home" to="/">
          <ArrowLeft aria-hidden="true" size={18} />
          Home
        </Link>
      )}
      <h1 className="join-title">{title}</h1>
      <p className="join-subtitle">{subtitle}</p>
    </header>
    <div className="join-card">{children}</div>
  </div>
);
