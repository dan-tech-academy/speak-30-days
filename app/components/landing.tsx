import Link from "./ui/link";
import { DemoPrompter, DemoRecChip, DemoWave } from "./landing-demo";
import { PLANS, formatUsd } from "@/lib/billing/plans";
import { weekRanges } from "@/lib/journey-rules";
import { ArrowRightIcon, CheckIcon, ClockIcon, PlayIcon, VideoIcon } from "./ui/icons";
import { LandingGoals } from "./landing-goals";
import { MarketingFooter, MarketingNav, PlanList, QuestionList, startHref, type Question } from "./landing-shell";
import { RevealText } from "./reveal-text";

/* The landing page (Landing.dc.html at 1440, LandingMobile.dc.html at 390). One markup for both:
   web.css lays it out by the width of the .s30 root. The figures in the mocks are the design's
   sample take; prices come from the billing plans. */

const WEEK_TITLES = ["Introduce yourself", "Tell a story", "Take a stand", "Persuade and look back"];

/** The weeks of a 30-day journey, as the landing page names them; day 1 is the one that opens first. */
const WEEKS = weekRanges(30).map((range, index) => ({
  title: `Week ${range.week_number}: ${WEEK_TITLES[index]}`,
  days: Array.from({ length: range.last_day - range.first_day + 1 }, (_, offset) => range.first_day + offset),
}));

/** Marks of the sample 88-second take: four filler words and one long pause, in timeline order. */
const SAMPLE_MARKS = [
  { kind: "filler", left: "3.4%" },
  { kind: "filler", left: "18.2%" },
  { kind: "pause", left: "43.2%", width: "2.4%" },
  { kind: "filler", left: "59.1%" },
  { kind: "filler", left: "73.9%" },
] as const;

const PROOF_TAKES = [
  { day: "Day 1", length: "01:52" },
  { day: "Day 30", length: "01:29" },
];

const PROOF_FIGURES = [
  { from: "4.8", to: "1.2", label: "filler words a minute" },
  { from: "5", to: "1", label: "long pauses" },
  { from: "2", to: "4", label: "confidence, self-rated" },
];

const FEEDBACK_POINTS = ["One thing for tomorrow", "Marked on your video, to the second", "Three fixes, each with a 2-minute drill"];

const PRIVACY_POINTS = ["No public link", "Delete any take, any time", "AI listens only to coach you"];

const FREE_FEATURES = [
  "30, 60 or 90 days, a script every day",
  "Voice-following teleprompter",
  "AI coach on your first take",
  "Self-rating after every take",
  "1 journey at a time",
  "1 GB storage",
];

const PRO_FEATURES = [
  "Record any day",
  "AI coach on every take",
  "AI help with your script",
  "Fillers and pauses marked on your video",
  "3 fixes with 2-minute drills",
  "Full progress charts",
  "Unlimited journeys",
  "50 GB storage",
];

const QUESTIONS: Question[] = [
  { question: "I'm a bad speaker. Can I do this?", answer: "Yes. You read one short script a day, written for you." },
  { question: "How long does a day take?", answer: "About 5 minutes." },
  { question: "What if I don't want to be on video?", answer: "Record audio only. Every take is private." },
  { question: "What if I miss a day?", answer: "Nothing is lost. That day waits until you record it." },
  { question: "Is it really free?", answer: "Yes. Free covers your whole journey and AI feedback on your first take. Pro adds AI feedback on every take." },
];

/** The silhouette standing in for the presenter in the camera mocks. */
function CamFigure({ className, fit }: { className: string; fit: "meet" | "slice" }) {
  return (
    <svg className={className} viewBox="0 0 100 100" preserveAspectRatio={`xMidYMax ${fit}`} aria-hidden="true"><ellipse cx="50" cy="38" rx="12.5" ry="15"></ellipse><rect x="45" y="50" width="10" height="13"></rect><path d="M10 100C10 77 27 62 50 62s40 15 40 38z"></path></svg>
  );
}

/** The marked timeline of the sample take and its legend. */
function SampleTimeline({ label }: { label?: string }) {
  return (
    <>
      <div className="tl" role={label ? "img" : undefined} aria-label={label}>
        <span className="tl-track"></span>
        {SAMPLE_MARKS.map((mark) => mark.kind === "pause"
          ? <span key={mark.left} className="mk-pause" style={{ left: mark.left, width: mark.width }}></span>
          : <span key={mark.left} className="mk-filler" style={{ left: mark.left }}></span>)}
      </div>
      <div className="row wrap" style={{ "--gap": "6px 16px" }}><span className="key">Filler words 4</span><span className="key is-pause">Long pauses 1</span></div>
    </>
  );
}

export function Landing({ signedIn }: { signedIn: boolean }) {
  const start = startHref(signedIn);
  return (
    <div className="s30 is-white">

      <div className="w-wrap">
        <MarketingNav page="landing" signInHref={start} />

        <section className="w-hero" aria-labelledby="hero-title">
          <h1 id="hero-title" className="display w-h1 w-hero-title"><RevealText text="Get confident on camera." /></h1>
          <Link className="btn btn-air btn-lg m-sheen" href={start}>Start Day 1 free</Link>
          <ul className="w-facts">
            <li><CheckIcon className="is-s" />Free, no card</li>
            <li><ClockIcon className="is-s" />5 minutes a day</li>
            <li><VideoIcon className="is-s" />Record yourself</li>
          </ul>

          <div className="w-stage" role="img" aria-label="The recording screen: the text follows your voice, and the coach leaves one note after the take">
            <div className="w-monitor is-studio">
              <div className="cam w-cam">
                <CamFigure className="cam-fig w-cam-fig" fit="meet" />
                <div className="over row between w-cam-top">
                  <DemoRecChip />
                  <span className="chip chip-over">Day 9</span>
                </div>
                <DemoPrompter text="And I laughed with them. I closed the laptop and told them why I built the tool, and what I got wrong…" start={11} />
                <div className="over row w-cam-bottom">
                  <span className="chip chip-over" style={{ flex: "0 0 auto" }}>Following your voice</span>
                  <DemoWave still="M4 12v4M12 9v10M20 6v16M28 10v8M36 4v20M44 8v12M52 11v6M60 7v14M68 3v22M76 9v10M84 12v4M92 6v16M100 10v8M108 5v18M116 8v12M124 11v6M132 4v20M140 9v10M148 7v14M156 12v4M164 6v16M172 10v8M180 3v22M188 8v12M196 11v6M204 7v14M212 10v8M220 5v18M228 9v10M236 12v4" />
                </div>
              </div>
            </div>
            <div className="w-note">
              <p className="title">Tomorrow: take a breath before every number instead of saying “um”.</p>
            </div>
          </div>
        </section>
      </div>

      <section className="w-band is-gray" style={{ marginTop: "120px" }} aria-labelledby="aud-title">
        <div className="w-wrap">
          <div className="w-head is-center">
            <h2 id="aud-title" className="display w-h2">Pick your goal.</h2>
          </div>
          <LandingGoals />
        </div>
      </section>

      <section id="how" className="w-band" aria-labelledby="how-title">
        <div className="w-wrap">
          <div className="w-head is-center">
            <h2 id="how-title" className="display w-h2">How it works.</h2>
          </div>
          <ol className="w-steps">
            <li className="w-step">
              <div className="w-step-art">
                <div className="row" style={{ "--gap": "6px" }}><span className="chip">210 words</span><span className="chip">01:30</span></div>
                <p className="small muted">Two years ago I stood in front of forty developers, hit run on my demo, and the screen went white. I'm Dan, a software engineer…</p>
              </div>
              <h3 className="display w-h3">Read your script</h3>
            </li>
            <li className="w-step">
              <div className="w-step-art is-studio">
                <span className="chip chip-over" style={{ alignSelf: "flex-start" }}><span className="tally is-live"></span>REC 00:03</span>
                <p className="prompter" style={{ padding: "0", background: "transparent", fontSize: "20px", WebkitBackdropFilter: "none", backdropFilter: "none" }}><span className="said">Two years ago I stood in front of</span> <span className="now">forty</span> developers, hit run on my demo…</p>
              </div>
              <h3 className="display w-h3">Record yourself</h3>
            </li>
            <li className="w-step">
              <div className="w-step-art" style={{ "--surface": "#FFFFFF" }}>
                <SampleTimeline label="An 88-second timeline with 4 filler words and 1 long pause" />
                <p className="small strong">Tomorrow: breathe before every number.</p>
              </div>
              <h3 className="display w-h3">Get one fix</h3>
            </li>
          </ol>
        </div>
      </section>

      <section id="plan" className="w-band is-studio" aria-labelledby="plan-title">
        <div className="w-wrap">
          <div className="w-head is-center">
            <h2 id="plan-title" className="display w-h2">One skill a week.</h2>
          </div>
          <div className="w-weeks">
            {WEEKS.map((week) => (
              <div key={week.title} className="w-week">
                <h3 className="title">{week.title}</h3>
                <div className="strip" style={week.days.length === 7 ? undefined : { gridTemplateColumns: `repeat(${week.days.length}, minmax(0, 1fr))` }}>
                  {week.days.map((day, column) => <span key={day} className={day === 1 ? "cell is-today" : "cell"} style={{ "--c": column }}>{day}</span>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="w-band" aria-labelledby="fb-title">
        <div className="w-wrap w-duo">
          <div className="stack" style={{ "--gap": "28px" }}>
            <h2 id="fb-title" className="display w-h2">Know what to fix.</h2>
            <ul className="w-points">
              {FEEDBACK_POINTS.map((point, index) => <li key={point} style={{ "--k": index }}><CheckIcon /><span className="strong">{point}</span></li>)}
            </ul>
          </div>
          <div className="stack" style={{ "--gap": "14px" }} role="img" aria-label="The feedback: one thing for tomorrow, a marked timeline and two numbers">
            <div className="slate is-studio m-lit" style={{ padding: "30px" }}>
              <p className="display d-m">Tomorrow: take a breath before every number instead of saying “um”.</p>
            </div>
            <div className="card stack" style={{ "--gap": "12px", padding: "24px" }}>
              <div className="row between"><h3 className="title">Listen back</h3><span className="timecode faint">01:28</span></div>
              <SampleTimeline />
              <div className="grid-2" style={{ "--gap": "8px" }}>
                <span className="moment"><span className="timecode">00:03</span>“um” before “forty”</span>
                <span className="moment is-pause"><span className="timecode">00:38</span>2.1 s pause</span>
              </div>
            </div>
            <div className="grid-2" style={{ "--gap": "14px" }}>
              <div className="card stat"><p className="stat-value">150 <small>wpm</small></p><p className="caption">Pace, on target</p></div>
              <div className="card stat"><p className="stat-value">94%</p><p className="caption">On script</p></div>
            </div>
          </div>
        </div>
      </section>

      <section className="w-band is-tight" style={{ paddingTop: "0" }} aria-labelledby="proof-title">
        <div className="w-wrap">
          <div className="w-head is-center">
            <h2 id="proof-title" className="display w-h2">Day 1 vs Day 30.</h2>
          </div>
          <div className="w-proof" role="img" aria-label="Two takes: Day 1 at 01:52 and Day 30 at 01:29">
            {PROOF_TAKES.map((take) => (
              <div key={take.day} className="cam w-proof-cam"><CamFigure className="cam-fig" fit="slice" /><span className="over playbtn" style={{ left: "50%", top: "50%", transform: "translate(-50%, -50%)" }}><PlayIcon className="is-l" /></span><span className="over chip chip-over" style={{ left: "16px", bottom: "16px" }}>{take.day}</span><span className="over chip chip-over" style={{ right: "16px", bottom: "16px" }}>{take.length}</span></div>
            ))}
          </div>
          <div className="w-trio" style={{ marginTop: "20px" }}>
            {PROOF_FIGURES.map((figure) => (
              <div key={figure.label} className="w-tile"><p className="display w-h3 row" style={{ "--gap": "10px" }}>{figure.from}<ArrowRightIcon />{figure.to}</p><p className="muted">{figure.label}</p></div>
            ))}
          </div>
        </div>
      </section>

      <section className="w-band is-gray" aria-labelledby="priv-title">
        <div className="w-wrap">
          <div className="w-head is-center">
            <h2 id="priv-title" className="display w-h2">Private by default.</h2>
          </div>
          <div className="w-trio">
            {PRIVACY_POINTS.map((point) => <div key={point} className="w-tile"><h3 className="display w-h3">{point}</h3></div>)}
          </div>
          <p className="small faint center" style={{ marginTop: "24px" }}>Audio is transcribed by Cloudflare Workers AI and reviewed by Anthropic Claude.</p>
        </div>
      </section>

      <section className="w-band" aria-labelledby="price-title">
        <div className="w-wrap">
          <div className="w-head is-center">
            <h2 id="price-title" className="display w-h2">Start free.</h2>
          </div>
          <div className="w-plans">
            <article className="w-plan">
              <div className="row between is-base"><h3 className="display w-price">Free</h3><p className="display w-price">$0</p></div>
              <PlanList items={FREE_FEATURES} />
            </article>
            <article className="w-plan is-studio m-lit" style={{ background: "var(--bg)" }}>
              <div className="stack" style={{ "--gap": "6px" }}>
                <div className="row between is-base"><h3 className="display w-price">Pro</h3><p className="display w-price">{formatUsd(PLANS.yearly.usd)}</p></div>
                <p className="muted" style={{ textAlign: "right" }}>{`a year, or ${formatUsd(PLANS.monthly.usd)} a month`}</p>
              </div>
              <PlanList items={PRO_FEATURES} />
            </article>
          </div>
          <div className="row" style={{ justifyContent: "center", marginTop: "40px" }}><Link className="btn btn-air btn-lg" href={start}>Start Day 1 free</Link></div>
        </div>
      </section>

      <section className="w-band is-gray" aria-labelledby="faq-title">
        <div className="w-wrap w-faq">
          <h2 id="faq-title" className="display w-h2">Questions</h2>
          <QuestionList questions={QUESTIONS} />
        </div>
      </section>

      <section className="w-band is-tight" aria-labelledby="final-title">
        <div className="w-wrap">
          <div className="w-final is-studio m-lit">
            <h2 id="final-title" className="display w-h1"><RevealText text="Start today." /></h2>
            <Link className="btn btn-air btn-lg m-sheen" href={start}>Start Day 1 free</Link>
          </div>
        </div>
      </section>

      <MarketingFooter links={[{ href: "/pricing", label: "Pricing" }, { href: start, label: "Sign in" }]} />

    </div>
  );
}
