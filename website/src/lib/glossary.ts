/** Plain-English explanations of the technical terms used on the site. One place, so every page explains a
 *  term the same way. Used by <Term>. Keep each under ~40 words and free of figures that belong in data files. */
export const GLOSSARY = {
  '10-K': 'A Form 10-K is the annual report every US public company must file with the SEC, the US markets regulator. It contains the financial statements plus long sections of text and notes.',
  token: 'A small piece of text an AI model reads or writes, roughly three quarters of a word. The more tokens a model reads, the more it costs and usually the longer it takes.',
  rag: 'Retrieval-augmented generation: first search the document for the parts that look relevant, then give only those parts to the AI and ask the question.',
  embedding: 'A list of numbers that represents the meaning of a piece of text. Texts with similar meaning get similar numbers, so a computer can find the passages closest to a question.',
  chunk: 'One small piece of the report. We cut each report into pieces of 1,000 characters, each overlapping the next by 200, so a sentence is never lost at a cut.',
  json: 'A structured text format that programs can read. We asked the AI to answer in a fixed JSON layout so our scoring system could check every field automatically.',
  gaap: 'Generally Accepted Accounting Principles: the official US accounting rules that the audited financial statements follow.',
  'non-gaap': 'A figure the company calculates its own way, outside the official accounting rules, such as Nike’s EBIT. Companies must show how it relates to an official figure.',
  ebit: 'Earnings before interest and taxes: profit before interest costs and income tax are taken out. Nike reports it as a non-GAAP figure.',
  temperature: 'A model setting that controls how much its answers vary from one attempt to the next. We left it at the default on purpose, because variation between attempts was one thing we wanted to measure.',
  caching: 'When the same long text is sent to the model again, the provider can reuse its earlier work and charge less for those tokens. It happens automatically.',
  median: 'The middle value: half of the responses were faster than this and half were slower.',
  p90: 'The 90th percentile: 90% of responses were faster than this. It shows how slow the slower responses got.',
  'response-format': 'The fixed JSON layout every answer had to follow. An answer in the correct format can still be wrong; format alone earns no points.',
  'exact-quotes': 'We asked the AI to quote the lines of the report it used. Our scoring system checks that each quote appears word for word in the report.',
  'answer-key': 'Our list of the correct answer to each question, with its value, unit and accounting basis, taken from the reports.',
  'ai-judge': 'A second AI call that checks written explanations against points listed in our answer key. We used it only where a number alone could not be checked.',
  n8n: 'An open-source tool for building automated workflows by connecting boxes (nodes) on a canvas. We built the whole benchmark as three n8n workflows.',
  'vertex-ai': 'Google Cloud’s service for calling AI models such as Gemini. Our workflows sent every question to Gemini through Vertex AI.',
  'fiscal-year': 'A company’s own financial year. Costco’s fiscal 2026 ended on 30 August 2026 and Nike’s on 31 May 2026.',
  'ideal-case': 'An ideal-case comparison shows how well the AI does when it is handed exactly the right text. It isn’t automatic: we picked the section ourselves, knowing where the answer was.',
  'capacity-limit': 'Google’s service returned error 429: it had no capacity left for our requests. That says nothing about how good the model is.',
  provisional: 'Our answer key has not yet had manual verification by a second person, so every score on this site could still change.',
} as const;

export type GlossaryKey = keyof typeof GLOSSARY;
