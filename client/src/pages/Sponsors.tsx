import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import SponsorCard from "../components/SponsorCard";
import { getSponsors } from "../api/sponsorsApi";
import { useAuth } from "../auth/useAuth";
import EditSponsorModal from "../components/EditSponsorModal";
import NewSponsorModal from "../components/NewSponsorModal";
import ImportOldSponsors from "../components/ImportOldSponsors";
import "../style/sponsors.css";
import { ImageBlock } from "../components/image_block/ImageBlock";
import PageTitle from "../components/PageTitle";
import {
  dedupeSponsorsByName,
  sponsorPageKey,
  type Sponsor,
  type SponsorKind,
  type SponsorLocation,
} from "../util/sponsors";
import {
  areaHeading,
  areasFor,
  SPONSOR_KINDS,
  SPONSOR_LOCATIONS,
  sponsorKind,
  sponsorPlace,
} from "../util/sponsorGroups";

type Chip = SponsorKind | "all";

const CHIPS: { value: Chip; label: string }[] = [
  { value: "all", label: "All" },
  ...SPONSOR_KINDS,
];

const Sponsors = () => {
  const { role } = useAuth();
  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<Chip>("all");
  const [location, setLocation] = useState<SponsorLocation>("cbd");
  const [editingSponsor, setEditingSponsor] = useState<
    (Sponsor & { _id: string }) | null
  >(null);
  const [imageVersion, setImageVersion] = useState(0);

  const loadSponsors = useCallback(async () => {
    try {
      const data = await getSponsors();
      setSponsors(data);
    } catch (err) {
      console.error("Error loading sponsors:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSponsors();
  }, [loadSponsors]);

  if (loading) {
    return (
      <div style={{ textAlign: "center", padding: "2rem" }}>
        Loading Sponsors...
      </div>
    );
  }

  const sorted = [...sponsors].sort((a, b) => a.name.localeCompare(b.name));
  const query = search.trim().toLowerCase();
  const matching = sorted
    .filter(
      (s) =>
        s.name.toLowerCase().includes(query) &&
        (kind === "all" || sponsorKind(s) === kind)
    )
    .map((sponsor) => ({ sponsor, place: sponsorPlace(sponsor) }));

  // Only tabs with something to show; if the chosen one has nothing (while
  // searching, say), show the first that does.
  const tabs = SPONSOR_LOCATIONS.filter(({ value }) =>
    matching.some(({ place }) => place.location === value)
  );
  const activeTab = tabs.some(({ value }) => value === location)
    ? location
    : tabs[0]?.value;

  const groups = activeTab
    ? areasFor(activeTab, sponsors)
        .map((area) => ({
          area,
          sponsors: matching.filter(
            ({ place }) => place.location === activeTab && place.area === area
          ),
        }))
        .filter((group) => group.sponsors.length > 0)
    : [];

  const uniqueSponsors = dedupeSponsorsByName(sorted);
  const marqueeSponsors = [...uniqueSponsors, ...uniqueSponsors];
  return (
    <div className="sponsors-page mb-40">
      <PageTitle title="OUR SPONSORS" />

      {/* MARQUEE + OVERLAPPING MEMBERSHIP CARD */}
      <div className="sponsors-marquee-shell">
        <div className="sponsors-marquee-track-wrap">
          <div className="sponsors-marquee-track">
            {marqueeSponsors.map((s, index) => {
              const pageKey = sponsorPageKey(s.name);
              return (
                <div
                  key={index}
                  className="sponsors-marquee-card"
                  style={{
                    backgroundColor: "#ffffff",
                    borderRadius: "15px",
                    width: "120px",
                    height: "120px",
                    boxShadow: "5px 5px 0px var(--color-yellow-medium)",
                    flexShrink: 0,
                    padding: "0.5rem",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                  }}
                >
                  <ImageBlock
                    pageKey={pageKey}
                    alt={s.name}
                    className="logo-fit"
                    style={{ borderRadius: "8px" }}
                    editable={false}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* CSS taken from sponsor.css formerly sponsors-membership-card */}
        <ImageBlock
          pageKey="membership-card"
          alt="Membership Card"
          className="membership-card-frame"
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            maxWidth: "130px",
            zIndex: "2",
            border: "3px solid #ffffff",
            borderRadius: "12px",
          }}
          editable={true}
        />
      </div>

      {/* MEMBERSHIP BLURB */}
      <section className="sponsors-blurb">
        <div className="sponsors-centered-content">
          <p>
            Present your KAC membership card to our sponsors and receive these
            amazing deals!
          </p>
        </div>
      </section>

      {/* REST OF CONTENT - centered */}
      <div className="sponsors-centered-content sponsors-content-shell">
        {/* SEARCH BAR */}
        <section className="sponsors-search-section">
          <p className="sponsors-hint">Hover over a sponsor to see details</p>
          <div className="sponsors-search-wrap">
            <input
              type="text"
              placeholder="Search For Your Favourite Sponsors...!"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="sponsors-search-input"
            />
            <span className="sponsors-search-icon">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </span>
          </div>
        </section>

        {/* CATEGORY CHIPS */}
        <div className="sponsors-chips" role="group" aria-label="Category">
          {CHIPS.map((chip) => (
            <button
              key={chip.value}
              type="button"
              aria-pressed={kind === chip.value}
              onClick={() => setKind(chip.value)}
              className="sponsors-chip"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* LOCATION TABS */}
        <div className="sponsors-tabs" role="tablist" aria-label="Location">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.value}
              onClick={() => setLocation(tab.value)}
              className="sponsors-tab-button"
            >
              {tab.label}
              {activeTab === tab.value && (
                <motion.span
                  layoutId="sponsor-underline"
                  transition={{ type: "spring", bounce: 0, duration: 0.4 }}
                  className="sponsors-tab-pill"
                />
              )}
            </button>
          ))}
        </div>

        {role === "admin" && (
          <NewSponsorModal sponsors={sponsors} onCreated={loadSponsors} />
        )}
        {role === "admin" && (
          <ImportOldSponsors
            onImported={() => {
              void loadSponsors();
              setImageVersion((version) => version + 1);
            }}
          />
        )}

        {/* ONE SECTION PER AREA */}
        {activeTab &&
          groups.map((group) => (
            <section key={group.area}>
              <h2 className="sponsors-section-title">
                {areaHeading(activeTab, group.area)}
              </h2>
              <div className="sponsors-grid">
                {group.sponsors.map(({ sponsor: s }) => (
                  <SponsorCard
                    key={s._id ?? s.name}
                    name={s.name}
                    description={s.description}
                    sponsorId={s._id}
                    imageVersion={imageVersion}
                    onEdit={() => {
                      if (s._id) setEditingSponsor({ ...s, _id: s._id });
                    }}
                    onDelete={loadSponsors}
                  />
                ))}
              </div>
            </section>
          ))}

        {/* NO RESULTS */}
        {matching.length === 0 && (
          <p className="sponsors-empty-state">No sponsors found.</p>
        )}
      </div>

      {editingSponsor && (
        <EditSponsorModal
          sponsor={editingSponsor}
          sponsors={sponsors}
          onClose={() => setEditingSponsor(null)}
          onEdited={() => {
            void loadSponsors();
            setImageVersion((version) => version + 1);
          }}
        />
      )}
    </div>
  );
};

export default Sponsors;
