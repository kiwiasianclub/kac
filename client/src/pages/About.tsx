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
      {/** About us: photo hero with editable text and mascot */}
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
