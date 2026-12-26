/* oxlint-disable next/no-img-element -- These portraits are local WebPs served by the Sites Worker. */
import { DEMO_BOARD_IDS, findMember } from '@/lib/board-data';
import { DocumentLink } from './document-link';
import { Wordmark } from './wordmark';
import styles from './landing.module.css';

const lineup = [
  'steve-stoute',
  'sam-altman',
  'daniel-ek',
  'lulu-cheng-meservey',
  'david-heinemeier-hansson',
  'rick-rubin',
  'marc-andreessen',
];

const questions: Record<string, string> = {
  'daniel-ek':
    'How long did those customers take to upgrade? If most needed six weeks, why give them two?',
  'david-heinemeier-hansson':
    'If support is what costs you money, why not keep the product free and charge for support?',
  'lulu-cheng-meservey':
    'A team opens your app on day fifteen. Can they still get to their work? Tell them that on day one.',
};

function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      aria-hidden="true"
    >
      <path
        d="M4 12h16m-7-7 7 7-7 7"
        transform={down ? 'rotate(90 12 12)' : undefined}
      />
    </svg>
  );
}

export default function Home() {
  return (
    <main className={styles.landing}>
      <header className={styles.nav}>
        <Wordmark />
        <nav aria-label="Main">
          <a href="#how">How it works</a>
          <DocumentLink href="/board">
            All advisers <Arrow />
          </DocumentLink>
        </nav>
      </header>
      <section className={styles.cover} aria-labelledby="headline">
        <div className={styles.intro}>
          <h1 id="headline">
            Your board of <em>directors.</em>
          </h1>
          <p>
            Talk through a tough call with AI advisers modeled on founders and
            investors. Hear where they disagree.
          </p>
          <div className={styles.actions}>
            <DocumentLink className={styles.primary} href="/board">
              Build your board <Arrow />
            </DocumentLink>
            <a href="#sample">
              See a sample meeting <Arrow down />
            </a>
          </div>
        </div>
        <nav
          className={styles.lineup}
          aria-label="Choose an adviser to start your board"
        >
          {lineup.map((id) => {
            const member = findMember(id)!;
            return (
              <DocumentLink
                href={`/board?adviser=${id}`}
                key={id}
                aria-label={'Build a board with ' + member.name}
              >
                <img src={member.image} alt="" />
                <span>
                  {member.name} <Arrow />
                </span>
              </DocumentLink>
            );
          })}
        </nav>
      </section>
      <section
        id="sample"
        className={styles.sample}
        aria-labelledby="sample-title"
      >
        <div className={styles.spread}>
          <div className={styles.story}>
            <p className={styles.label}>Sample meeting</p>
            <h2 id="sample-title">
              Should we drop our <em>free plan?</em>
            </h2>
            <p>
              Free users file 38% of our support tickets. But one in three
              paying customers first found us through a free workspace.
            </p>
            <p>
              We’re thinking of switching to a 14-day trial. What would we lose?
            </p>
            <DocumentLink
              className={styles.primary}
              href="/board?sample=pricing"
            >
              Try this meeting <Arrow />
            </DocumentLink>
          </div>
          <div className={styles.transcript}>
            <p className={styles.label}>What the AI advisers might ask</p>
            {DEMO_BOARD_IDS.map((id) => {
              const member = findMember(id)!;
              return (
                <article key={id}>
                  <img src={member.image} alt="" loading="lazy" />
                  <div>
                    <h3>{member.name}</h3>
                    <p>{questions[id]}</p>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>
      <section id="how" className={styles.how} aria-labelledby="how-title">
        <div className={styles.spread}>
          <h2 id="how-title">How it works</h2>
          <div className={styles.answers}>
            <h3>Who’s in the room?</h3>
            <p>
              You chair the meeting. Pick three to six AI advisers who might see
              your decision differently. The people pictured don’t participate.
            </p>
            <h3>What do I bring?</h3>
            <p>
              Start with the choice you face. Give the board a few facts and
              tell it which way you’re leaning. Then ask what would make that
              choice a mistake.
            </p>
            <h3>Can I interrupt?</h3>
            <p>
              Yes. In a voice meeting, turn on your mic and jump in. Call on an
              adviser by name or type a follow-up. One AI voice speaks for the
              board.
            </p>
            <h3>What do I take away?</h3>
            <p>
              When you end the meeting, you get a written summary of what the
              board recommends, where it disagrees, and what to do next.
              Download the summary before you leave. Refreshing clears the
              meeting.
            </p>
            <DocumentLink className={styles.primary} href="/board">
              Build your board <Arrow />
            </DocumentLink>
          </div>
        </div>
      </section>
      <footer className={styles.footer}>
        <Wordmark />
        <a href="https://www.davidsenra.com/">
          Portraits from David Senra <Arrow />
        </a>
      </footer>
    </main>
  );
}
