# BRV Model Comparison

*Current Jev | TypeSafe Jev 1.14 | ScaleDown CDM*

*Research summary — 27 October 2026*

## Decision in brief

**Recommendation: retain Jev for now.** ScaleDown Classify-1 does not demonstrate a compelling accuracy, latency or cost advantage for Business Validation Rules (BRV/BVR). Jev 1.14 is worth evaluating if our deployed Jev version is older. ScaleDown’s Extract and Compress models may be more useful as complementary workflow components.

## Model fit for BRV

| **Option**                 | **BRV fit**                                                        | **Assessment**                                                                                         |
|----------------------------|--------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|
| **Current Jev (baseline)** | Existing semantic business-rule checks                             | Retain; exact model version, configuration and production metrics still need confirmation.             |
| **TypeSafe Jev 1.14**      | Typed yes/no (Noul), Choice and Score decisions with probabilities | Strong fit for bounded, interpretable semantic rule checks and review thresholds.                      |
| **ScaleDown Classify-1**   | Labels, choices and probabilistic classification                   | Viable alternative, but not currently justified as a replacement; better explored for tagging/routing. |

## Public evidence, latency, cost, and API differences

**Independent benchmark (21 Oct 2026):** 1,342 text-only decisions across 31 categories; not an OrgWorkspace BRV test. [1]

| **Metric**                             | **Jev 1.14**        | **ScaleDown Classify-1** |
|----------------------------------------|---------------------|--------------------------|
| **Accuracy**                           | 76.8% (1,030/1,342) | 41.0% (550/1,342)        |
| **Median latency**                     | 179 ms              | 268 ms                   |
| **p95 latency**                        | 269 ms              | 362 ms                   |
| **Measured cost / 1K decisions**       | $0.024571          | $0.021388               |
| **OpenRouter input price / 1M tokens** | $0.042             | $0.040 (promotional)    |
| **Listed context window**              | 262K*              | 1M                       |

**Interpretation.** Jev was faster and substantially more accurate on this particular public benchmark; Classify was slightly cheaper. The test measures general typed decisions, not our own rules, and the authors caution against universal rankings. The listed token-price gap is only ~4.8%; the 1M context figure is a capacity limit, not proof of better BRV performance. [1–3]

## API differences that matter

- **Jev:** structured state + typed questions; returns decisions and probability distributions, not prose. Good fit for existing Jev-style validation. [4]

- **Classify-1:** OpenRouter supports a Jev-compatible Decisions API, but ScaleDown also has a separate native /classify endpoint using text/document + label rubrics and top-label scores. Check how existing JSON state is serialized before assuming drop-in equivalence. [3, 5]

- **Context and documents:** Classify offers a larger listed context and a document/OCR path. Jev’s 262K length is an extended mode; TypeSafe notes long-context operation may be slower/less accurate. Check the exact provider/endpoint. [2–5]

## Why not replace Jev with Classify-1 now?

- **No demonstrated quality gain.** A large public general-decision test favored Jev strongly. That is a reason to investigate, not proof of production superiority. [1]

- **Little economic upside.** The $0.002/M-token price gap is too small to offset migration, retuning, monitoring, or possible extra manual reviews. [2–3]

- **Integration and calibration risk.** Different state representation, label rubrics and score semantics can change decisions and review thresholds. The existing Jev rules are already integrated.

- **Validation needs more than labels.** Numeric limits, required fields, dates and calculations should be enforced deterministically; both models should focus on ambiguous semantic judgments.

## Where ScaleDown’s other CDMs can help

| **Model**     | **Practical OrgWorkspace use**                                                                | **Guardrail**                                                                 |
|---------------|-----------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|
| **Extract**   | Pull invoice fields, claim identifiers, contract clauses and amounts into a BRV-ready schema. | Verify extraction against original source; compute exact rule checks in code. |
| **Summarize** | Shorten claim histories, contract reviews and lengthy audit notes for reviewers.              | Do not treat summaries as authoritative policy evidence.                      |
| **Compress**  | Reduce RAG results, repeated tool outputs and long agent context before expensive LLM calls.  | Test preservation of exceptions, negations and decisive clauses.              |
| **Classify**  | Intent tagging, document routing, ticket categorization and low-risk semantic labels.         | Not an automatic substitute for the BRV decision layer.                       |


## References

[1] [Independent System 1 Decision Benchmark (21 Oct 2026)](https://github.com/etsabary/system-1-decision-benchmark/blob/main/README.md)

[2] [Jev 1.14 — OpenRouter model and pricing](https://openrouter.ai/typesafe/jev-1.14)

[3] [ScaleDown Classify-1 — OpenRouter model and pricing](https://openrouter.ai/scaledown/classify-1)

[4] [TypeSafe — model documentation](https://docs.typesafe.ai/models)

[5] [ScaleDown — Classify API documentation](https://docs.scaledown.ai/api-reference/classify)

[6] [ScaleDown — Extract documentation](https://docs.scaledown.ai/api-reference/extract-overview)

[7] [ScaleDown — Summarize documentation](https://docs.scaledown.ai/api-reference/summarize-overview)

[8] [ScaleDown — Compress documentation](https://docs.scaledown.ai/api-reference/compress-overview)

\* Extended context can have different accuracy/latency characteristics. Figures are public-source snapshots, not internal measurements. Current production Jev version and performance remain unverified.
