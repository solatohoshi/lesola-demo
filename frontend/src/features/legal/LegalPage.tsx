import { useEffect } from 'react';
import { Link } from 'react-router';

type LegalDocument = 'terms' | 'privacy';

const SITE_NAME = 'Sapphic Lists';
const LEGAL_CONTACT = import.meta.env.VITE_LEGAL_CONTACT_EMAIL ?? 'privacy@example.com';

function useLegalMetadata(legalDocument: LegalDocument) {
  useEffect(() => {
    const title = legalDocument === 'terms' ? 'Terms of Use' : 'Privacy Policy';
    const description = legalDocument === 'terms'
      ? 'Terms governing accounts, community participation, user content, and use of Sapphic Lists.'
      : 'How Sapphic Lists collects, uses, shares, protects, and lets you control your personal information.';
    documentTitle(title, description);
  }, [legalDocument]);
}

function documentTitle(title: string, description: string) {
  document.title = `${title} | ${SITE_NAME}`;
  let descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
  if (!descriptionTag) {
    descriptionTag = document.createElement('meta');
    descriptionTag.name = 'description';
    document.head.append(descriptionTag);
  }
  descriptionTag.content = description;
}

export function LegalPage({ document: legalDocument }: { document: LegalDocument }) {
  useLegalMetadata(legalDocument);

  return (
    <article className="stackPage legalPage">
      <header className="legalHeader">
        <p className="eyebrow">Sapphic Lists</p>
        <h1>{legalDocument === 'terms' ? 'Terms of Use' : 'Privacy Policy'}</h1>
        <p className="muted">Effective {legalDocument === 'terms' ? 'August 14, 2026' : 'August 24, 2026'}</p>
        <nav className="legalDocumentNav" aria-label="Legal documents">
          <Link className={legalDocument === 'terms' ? 'active' : ''} to="/terms">Terms of Use</Link>
          <Link className={legalDocument === 'privacy' ? 'active' : ''} to="/privacy">Privacy Policy</Link>
        </nav>
      </header>

      {legalDocument === 'terms' ? <TermsContent /> : <PrivacyContent />}
    </article>
  );
}

function TermsContent() {
  return (
    <div className="legalDocument">
      <section>
        <h2>1. Agreement and eligibility</h2>
        <p>These Terms govern your use of Sapphic Lists (also called LESOLA). By creating an account or using the service, you agree to these Terms and acknowledge the <Link to="/privacy">Privacy Policy</Link>.</p>
        <p>You must be at least 13 years old to create an account. If the law where you live requires permission from a parent or guardian, you must have that permission. Do not use the service if you cannot legally agree to these Terms.</p>
      </section>

      <section>
        <h2>2. Accounts</h2>
        <p>Provide accurate account information, keep your password secure, and tell us promptly if you believe someone has accessed your account. You are responsible for activity performed through your account until you report unauthorized access.</p>
      </section>

      <section>
        <h2>3. Community conduct</h2>
        <p>Help keep this a respectful space. Do not harass or threaten others; post hateful, exploitative, deceptive, or illegal material; impersonate another person; expose someone’s private information; infringe intellectual-property rights; distribute malware or spam; scrape the service abusively; or interfere with its security or operation.</p>
        <p>We may remove content, limit features, or suspend accounts when reasonably necessary to enforce these Terms, protect users, comply with law, or keep the service operating. Moderation decisions may consider context and are not guaranteed to satisfy every user.</p>
      </section>

      <section>
        <h2>4. Your content</h2>
        <p>You keep ownership of content you submit, such as reviews, posts, replies, lists, images, and catalog suggestions. You give Sapphic Lists a non-exclusive, worldwide, royalty-free licence to host, store, reproduce, format, and display that content only as needed to operate, improve, secure, and promote the service. This licence ends when the content is deleted, except for retained backups, legal obligations, and content that must remain to preserve public conversations or catalog records.</p>
        <p>Only submit content you have the right to share. Public contributions can be copied or shared by other people, so avoid posting information you do not want made public.</p>
      </section>

      <section>
        <h2>5. Catalog information and outside services</h2>
        <p>Catalog descriptions, availability links, ratings, and community recommendations may be incomplete, outdated, or incorrect. They are provided for discovery, not as professional advice or a guarantee that media is available, suitable, or accurately represented.</p>
        <p>Links to streaming stores, publishers, and other third parties are governed by those services’ own terms and privacy practices. Sapphic Lists does not control their content, availability, or transactions.</p>
      </section>

      <section>
        <h2>6. Service availability and responsibility</h2>
        <p>The service is provided on an “as available” basis. We may change, pause, or discontinue features and cannot promise uninterrupted or error-free operation. Nothing in these Terms excludes rights or remedies that cannot legally be excluded. To the extent permitted by law, Sapphic Lists is not responsible for indirect or consequential losses arising from use of the service.</p>
      </section>

      <section>
        <h2>7. Ending your account</h2>
        <p>You can export your account data or request account deletion in Settings. Catalog items you submitted may remain with the attribution changed to “Deleted user”; public conversation content and files still needed by public content may also be retained as described in the Privacy Policy.</p>
      </section>

      <section>
        <h2>8. Changes and contact</h2>
        <p>We may update these Terms as the service changes. Material changes will be announced in the service or by email when appropriate, and we will request renewed acceptance when required. Questions can be sent to <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>.</p>
      </section>
    </div>
  );
}

function PrivacyContent() {
  return (
    <div className="legalDocument">
      <section className="legalNotice">
        <h2>Important privacy summary</h2>
        <p>Your profile and new lists are public by default. Your interests, ratings, reviews, lists, and community contributions may reveal sensitive information about you. You can make your profile and individual lists private, but reviews, posts, replies, and other content you publish can remain visible where you posted them.</p>
      </section>

      <section>
        <h2>1. Information we collect</h2>
        <ul>
          <li><strong>Account information:</strong> email address, password hash, verification status, display name, profile text, interests, avatar, background image, settings, and policy-acceptance record.</li>
          <li><strong>Activity and content:</strong> ratings, reviews, likes, bookmarks, progress, lists, posts, replies, follows, reports, catalog submissions, uploaded images, and moderation history.</li>
          <li><strong>Technical and analytics information:</strong> IP address, browser and device information, approximate location, referring page, pages viewed, feature interactions, request identifiers, security events, server logs, and identifiers used to distinguish browsers and sessions.</li>
        </ul>
        <p>We do not currently process payments or sell personal information. We use Google Analytics to understand audience size, navigation, searches, catalog interactions, registrations, and returning use. Google Analytics may set or read a first-party <code>_ga</code> cookie and receives information from your browser when its tag loads. We do not send email addresses, display names, search text, reviews, correction details, or other free-form user content in our custom analytics events.</p>
        <p>To count daily unique visitors, your browser stores a random identifier. The server converts it into a day-specific keyed hash and stores only that hash and the date. The analytics record does not contain your IP address, and its daily hash cannot be used to link visits across different days.</p>
      </section>

      <section>
        <h2>2. Why we use it</h2>
        <p>We use this information to create and secure accounts; send verification, password, and service emails; display profiles and user-created content; provide lists, recommendations, notifications, moderation, and support; understand which catalog and community features are useful; investigate abuse; maintain backups; measure reliability; and comply with legal obligations.</p>
      </section>

      <section>
        <h2>3. What is public</h2>
        <p>Unless you make your profile private, other people can view your profile details, interests, public lists, shelf summaries, ratings, and reviews. New lists are public unless you select “Make list private.” A private profile limits what appears on your profile page, but it does not automatically remove content you intentionally published elsewhere, including reviews, group posts, replies, catalog submissions, or list content already made public.</p>
      </section>

      <section>
        <h2>4. Service providers and disclosures</h2>
        <p>We use Vercel for the web application, Railway for the API and uploaded files, Neon for the PostgreSQL database, Resend for transactional email, and Google Analytics for site-usage measurement. These providers process information on our behalf and may store or process it in Canada, the United States, or other locations where they operate. Google explains how it handles information from sites using its services in its <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer noopener">partner-sites notice</a>. We may also disclose information when required by law, to protect users or the service, or during a legitimate transfer of the service with appropriate safeguards.</p>
        <p>Opening a link or remotely hosted image can send your IP address and browser information to that third-party host. Their privacy practices apply once you leave Sapphic Lists.</p>
      </section>

      <section>
        <h2>5. Storage, security, and retention</h2>
        <p>We use access controls, password hashing, encrypted HTTPS connections, validation, rate limits, and operational backups. No online service can guarantee absolute security.</p>
        <p>Account information is generally kept while your account is active. Authentication tokens, operational logs, backups, reports, audit records, and Google Analytics event data follow separate security and retention settings. Daily visitor hashes are retained for up to 90 days. When you delete your account, user-owned activity is removed, submitted catalog attribution is anonymized, and files still referenced by public content may be retained so that public pages are not broken. Backup copies expire through the applicable backup schedule.</p>
      </section>

      <section>
        <h2>6. Your choices and rights</h2>
        <p>You can change profile and list visibility, notification preferences, and profile information in Settings. You can also download an account-data export and request account deletion there. You can block or clear analytics cookies through your browser and use Google’s Analytics opt-out browser add-on. Depending on where you live, you may also have rights to access, correct, delete, restrict, or object to processing of your information, or withdraw consent where consent is the legal basis.</p>
        <p>To make a privacy request or ask a question, email <a href={`mailto:${LEGAL_CONTACT}`}>{LEGAL_CONTACT}</a>. We may need to verify your identity before completing a request.</p>
      </section>

      <section>
        <h2>7. Children</h2>
        <p>Sapphic Lists is not directed to children under 13, and they may not create accounts. If you believe a child under 13 has provided personal information, contact us so we can review and remove it.</p>
      </section>

      <section>
        <h2>8. Policy changes</h2>
        <p>We may update this Policy when our practices or legal obligations change. We will update the effective date, provide appropriate notice for material changes, and seek new consent when required.</p>
      </section>
    </div>
  );
}
