# Retrieval Validation Report

Generated: 2026-11-29 13:29

## Setup
- Documents indexed: 6 (2 domains)
- Chunks created: 19
- Embedding model: all-MiniLM-L6-v2
- Chunk size / overlap: 500 / 100
- Relevance threshold: 0.35
- Questions: 16 answerable, 4 unavailable-information

## Overall accuracy (answerable questions)
| Metric | Accuracy |
|---|---|
| Top-1 | 94% |
| Top-3 | 100% |
| Top-5 | 100% |

## Accuracy by query type
| Type | Questions | Top-1 | Top-3 | Top-5 |
|---|---|---|---|---|
| comparative | 4 | 100% | 100% | 100% |
| factual | 6 | 83% | 100% | 100% |
| procedural | 6 | 100% | 100% | 100% |

## Accuracy by domain
| Domain | Questions | Top-1 | Top-3 | Top-5 |
|---|---|---|---|---|
| hr | 8 | 100% | 100% | 100% |
| python | 8 | 88% | 100% | 100% |

## Unavailable-information questions
Correctly rejected (best score below 0.35): 4 of 4

| ID | Question | Best score | Rejected |
|---|---|---|---|
| hr-09 | What is the company stock option vesting schedule? | 0.287 | yes |
| hr-10 | Does the company provide health insurance for parents? | 0.265 | yes |
| py-09 | How do I deploy a Django application to AWS? | 0.227 | yes |
| py-10 | What is the syntax of async await in JavaScript? | 0.081 | yes |

## Every question
| ID | Type | First correct rank | Best score | Weak chunks in Top-5 |
|---|---|---|---|---|
| hr-01 | factual | 1 | 0.665 | 0 |
| hr-02 | factual | 1 | 0.624 | 3 |
| hr-03 | factual | 1 | 0.720 | 2 |
| hr-04 | procedural | 1 | 0.582 | 3 |
| hr-05 | procedural | 1 | 0.610 | 3 |
| hr-06 | procedural | 1 | 0.567 | 2 |
| hr-07 | comparative | 1 | 0.623 | 3 |
| hr-08 | comparative | 1 | 0.547 | 3 |
| hr-09 | unavailable | n/a | 0.287 | 5 |
| hr-10 | unavailable | n/a | 0.265 | 5 |
| py-01 | factual | 1 | 0.604 | 1 |
| py-02 | factual | 2 | 0.499 | 1 |
| py-03 | factual | 1 | 0.544 | 0 |
| py-04 | procedural | 1 | 0.530 | 4 |
| py-05 | procedural | 1 | 0.558 | 3 |
| py-06 | procedural | 1 | 0.609 | 3 |
| py-07 | comparative | 1 | 0.622 | 1 |
| py-08 | comparative | 1 | 0.761 | 1 |
| py-09 | unavailable | n/a | 0.227 | 5 |
| py-10 | unavailable | n/a | 0.081 | 5 |

## Low-relevance results

Every answerable question found a correct chunk in the Top-5.

Chunks scoring below 0.35 across all questions: 53 (these would be filtered out by the Retrieval Agent).

## Threshold guidance
- Lowest best-score of a correctly answered question: 0.499
- Highest best-score of an unavailable question: 0.287
- The scores are separable. A threshold near 0.39 fits this data.

## Limitations (edit after reviewing the numbers)
- Small test set (about 20 questions), so results are indicative, not final.
- Hit check uses keywords, which can mark a correct paraphrase as a miss.
- Comparative questions need information from more than one chunk.
- Sample documents are short and clean. Real documents will be harder.

## Proposed improvements for Milestone 2
- Retrieve more chunks for comparative queries (higher Top-K).
- Tune chunk size and overlap and re-run this script to compare.
- Add keyword (hybrid) search for exact terms such as codes and numbers.
- Add re-ranking of the Top-K chunks.
- Let the Query Understanding Agent rewrite vague queries before searching.
- Tune the relevance threshold using the scores above.
