import Executives from "../components/executive/Executives.tsx";

import "../style/common.css";
import "../style/about.css";
import PageTitle from "../components/PageTitle.tsx";
import AboutUs from "../components/AboutUs.tsx";

/**
  About Page Content
*/

const About = () => {
  return (
    <div className="about-page mb-40">
      <title>Kiwi Asian Club</title>
      {/** About us: same heading style as the team title, editable text and photo */}
      <PageTitle title="ABOUT US" />
      <AboutUs />

      {/** Title **/}
      <PageTitle title="MEET OUR TEAM" />

      {/** Executive Cards */}
      <section>
        <Executives />
      </section>
    </div>
  );
};

export default About;
