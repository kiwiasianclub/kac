import PageTitle from "../components/PageTitle";
import "../style/common.css";
import "../style/privacy.css";

const CONTACT_EMAIL = "kiwiasian@gmail.com";
const LAST_UPDATED = "8 December 2026";

const Privacy = () => (
  <div className="privacy-page">
    <PageTitle title="PRIVACY POLICY" />
    <article className="privacy-card">
      <p className="privacy-updated">Last updated: {LAST_UPDATED}</p>

      <p>
        This site is run by the Kiwi Asian Club (KAC), a student club at the
        University of Auckland. This page explains what information we collect
        when you use kiwiasianclub.com, why we collect it, and what you can ask
        us to do with it. We follow the New Zealand Privacy Act 2020.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Google sign-in:</strong> your name, email address and profile
          picture, which Google shares with us when you choose to sign in. We
          never see your Google password.
        </li>
        <li>
          <strong>Joining the club:</strong> your mobile number, gender,
          university, student ID and UPI (if you give them), year of study,
          faculty, how you found KAC, who signed you up, and whether you want a
          physical membership card.
        </li>
        <li>
          <strong>Event sign-ups:</strong> your answers to the event's
          questions, such as dietary requirements or a group buddy.
        </li>
        <li>
          <strong>Payments:</strong> membership and event payments are handled
          by Stripe. Your card details go straight to Stripe and are never
          stored by us. We keep a record that you paid and the amount.
        </li>
        <li>
          <strong>Contact form:</strong> your name, email and the message you
          send.
        </li>
        <li>
          <strong>Photos:</strong> photos taken at KAC events may be shown on
          this site and on our social media. If you would like a photo of you
          taken down, email us and we will remove it.
        </li>
      </ul>

      <h2>Why we collect it</h2>
      <p>
        To run your membership, manage event sign-ups and payments, check that
        you are a current member, contact you about club business, and
        understand who our members are (for example, to report to the University
        and to our sponsors in totals, not by name).
      </p>

      <h2>Who can see it</h2>
      <p>
        Your details can be seen by KAC's executive team and site admins, who
        use them only for club purposes. We do not sell your information or use
        it for advertising. We do not share it with anyone else unless the law
        requires it.
      </p>
      <p>
        We use these services to run the site, and they handle your information
        on our behalf: Google (sign-in), Stripe (payments), MongoDB Atlas
        (database), Amazon Web Services (photo storage) and Fly.io (hosting).
        Some of these keep data on servers outside New Zealand, including in
        Australia and the United States.
      </p>

      <h2>Cookies</h2>
      <p>
        We use a single cookie to keep you signed in. We do not use advertising
        cookies.
      </p>

      <h2>How long we keep it</h2>
      <p>
        We keep membership records for as long as we need them to run the club
        and keep our records, and then delete or anonymise them.
      </p>

      <h2>Your rights</h2>
      <p>
        You can ask to see the information we hold about you, ask us to correct
        it, or ask us to delete it. Email us at{" "}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> and we will
        reply as soon as we can. If you are not happy with our response, you can
        contact the Office of the Privacy Commissioner at{" "}
        <a href="https://www.privacy.org.nz" rel="noreferrer" target="_blank">
          privacy.org.nz
        </a>
        .
      </p>

      <h2>Changes</h2>
      <p>
        If we change this policy we will update the date at the top of this
        page.
      </p>
    </article>
  </div>
);

export default Privacy;
