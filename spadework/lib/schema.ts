import { z } from "zod";

/** Prose may cite sources inline as [s1] or [s1][s4]. */
const text = z.string().trim().min(1);
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const looseDate = z.string().regex(/^\d{4}(-\d{2}(-\d{2})?)?$/);
export const confidence = z.enum(["high", "medium", "low"]);

export const STATUSES = [
  "discovered",
  "investigating",
  "corroborated",
  "deeply-researched",
  "validated",
] as const;

export const source = z.strictObject({
  id: z.string().regex(/^s\d+$/),
  title: text,
  publisher: text,
  url: z.url(),
  /** primary: law, agency, court, dataset, company's own page about itself, first-hand account.
   *  vendor: a seller describing the problem it sells against. */
  kind: z.enum(["primary", "practitioner", "academic", "press", "analysis", "vendor"]),
  publishedOn: looseDate.nullable(),
  accessedOn: isoDate,
  observation: text,
  establishes: text,
  doesNotEstablish: text,
  confidence,
  /** Figures, names or rule numbers that must literally appear on the page. Not sentences. */
  anchors: z.array(z.string().min(2).max(60)).min(1).max(5),
  /** True when this source shows the problem itself, not the market or a competitor. */
  problemEvidence: z.boolean(),
});

const answer = z.strictObject({ answer: text, confidence });

export const VALIDATION_QUESTIONS = {
  exists: "Does the problem genuinely exist?",
  frequency: "How often does it occur?",
  pain: "How painful is it?",
  who: "Who experiences it?",
  buyer: "Who has authority and budget to pay?",
  alternatives: "What alternatives exist?",
  insufficiency: "Why are those insufficient?",
  barriers: "What stops a new competitor entering?",
  buildable: "Can it be built with current technology?",
  reach: "Can customers be reached economically?",
  size: "Is the market large enough?",
  failure: "What would cause it to fail?",
} as const;

export const opportunity = z.strictObject({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  oneLine: text,
  sectors: z.array(text).min(1),
  regions: z.array(text).min(1),
  status: z.enum(STATUSES),
  statusReason: text,
  confidence: z.strictObject({ level: confidence, reason: text }),
  researchedOn: isoDate,
  reviewBy: isoDate,
  reviewTrigger: text,
  problem: z.strictObject({ summary: text, visibleSymptom: text, rootCause: text }),
  workflow: z.strictObject({
    performs: text,
    feels: text,
    buys: text,
    steps: z.array(z.strictObject({ step: text, actor: text, tool: text, breaks: text.nullable() })).min(3),
    cost: text,
    failureConsequence: text,
    whyAlternativesInadequate: text,
  }),
  inflection: z.strictObject({
    changes: z.array(z.strictObject({ when: text, change: text })).min(1),
    buildableNow: text,
  }),
  competitors: z.array(z.strictObject({
    name: text, url: z.url(), product: text, targetCustomer: text, pricing: text,
    distribution: text, limitations: text, gap: text,
  })),
  failures: z.array(z.strictObject({
    name: text, attempted: text, outcome: text, why: text, lesson: text,
  })),
  orders: z.strictObject({ first: z.array(text), second: z.array(text), third: z.array(text) }),
  transfer: z.strictObject({ from: text, insight: text }),
  insight: z.strictObject({
    obvious: text, deeper: text, overlooked: text, timing: text, contrarian: text, strategic: text,
  }),
  commercial: z.strictObject({ whoPays: text, why: text, how: text, firstCustomers: text }),
  validation: z.strictObject({
    exists: answer, frequency: answer, pain: answer, who: answer, buyer: answer, alternatives: answer,
    insufficiency: answer, barriers: answer, buildable: answer, reach: answer, size: answer, failure: answer,
  }),
  risks: z.array(z.strictObject({ risk: text, severity: confidence, mitigation: text })),
  killCriteria: z.array(text),
  nextTests: z.array(text).min(1),
  /** Real purchasing evidence or customer interviews. Empty unless it exists. */
  purchasingEvidence: z.array(text),
  openQuestions: z.array(text),
  coverage: z.strictObject({ investigated: z.array(text).min(1), unavailable: z.array(text) }),
  sources: z.array(source).min(1),
  log: z.array(z.strictObject({ date: isoDate, entry: text })).min(1),
});

export const HORIZONS = { now: "Build now", soon: "One to two years", later: "Three years or more" } as const;
export const FIELDS = ["AI agents", "Software made by AI", "On-device AI", "India's digital rails", "Security and trust", "Real or fake media", "Glasses and wearables", "Robots and sensing", "Energy and climate", "Health and biology", "Open chips", "Space and new computing"] as const;

/** A technology idea to explore. Lighter than an opportunity: it argues for a first build, not a business. */
export const idea = z.strictObject({
  slug: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  oneLine: text,
  field: z.enum(FIELDS),
  horizon: z.enum(["now", "soon", "later"]),
  horizonReason: text,
  /** project: worth building to learn or to give away. product: someone might pay. bet: depends on science or rules that are not settled. */
  kind: z.enum(["project", "product", "bet"]),
  whatChanged: text,
  crowded: text,
  angle: text,
  hardPart: text,
  firstBuild: z.strictObject({ what: text, effort: text, needs: z.array(text).min(1), doneWhen: text }),
  whoCares: text,
  whoPays: text,
  alreadyThere: z.array(z.strictObject({ name: text, note: text })).min(2),
  kills: z.array(text).min(2),
  watch: z.array(text).min(1),
  skills: z.array(text).min(1),
  difficulty: z.enum(["weekend", "weeks", "months", "years"]),
  confidence: z.strictObject({ level: confidence, reason: text }),
  notChecked: z.array(text),
  researchedOn: isoDate,
  reviewBy: isoDate,
  sources: z.array(source).min(4),
});
export type Idea = z.infer<typeof idea>;
/** What reading all the ideas together suggests: where to start, and what they share. */
export const techNotes = z.strictObject({
  picks: z.array(z.strictObject({ slug: text, why: text })).min(1),
  threads: z.array(z.strictObject({ title: text, finding: text, ideas: z.array(z.string()).min(2) })),
});

export const signal = z.strictObject({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  status: z.enum(["discovered", "investigating", "set-aside"]),
  observedOn: isoDate,
  whatWeSaw: text,
  whyItMatters: text,
  whatIsMissing: text,
  sources: z.array(z.strictObject({ title: text, publisher: text, url: z.url(), anchors: z.array(z.string().min(2).max(60)).min(1) })).min(1),
});

/** Who has the problem, which is often not who pays. Ordered from least to most means. */
export const PEOPLE = ["Low-income workers", "Low-income households", "Small farmers", "Middle-income households", "Small businesses", "Mid-sized companies", "Large organisations", "Public bodies"] as const;
export const audiences = z.record(z.string(), z.strictObject({ people: z.array(z.enum(PEOPLE)).min(1), markets: z.array(text).min(1) }));

/** A finding that only shows up when entries are read together. */
export const pattern = z.strictObject({ title: text, finding: text, entries: z.array(z.string()).min(2) });

export type Pattern = z.infer<typeof pattern>;
export type Opportunity = z.infer<typeof opportunity>;
export type Source = z.infer<typeof source>;
export type Signal = z.infer<typeof signal>;
export type Status = (typeof STATUSES)[number];
