# OCR provider and cost evaluation - checked 9 December 2026

## Decision now

Keep the working local RapidOCR prototype for testing. No paid provider has been selected, purchased or benchmarked; no real samples were sent externally. First measure a consented real-document holdout set. Compare critical-field accuracy, unreadable rates, latency and manual correction time, then price an equivalent OCR/structured-extraction workload in an appropriate region. Local inference has compute/hosting costs even without an OCR API invoice.

## Primary-source pricing references

- [AWS Textract pricing](https://aws.amazon.com/textract/pricing/): the US West (Oregon) Detect Document Text example lists $0.0015/page for the first million pages. Structured forms, tables, queries and identity APIs have different charges. Basic OCR cost does not include all structured extraction. Verify chosen region/tier and current quote before approval.
- [Google Document AI pricing](https://cloud.google.com/products/document-ai/pricing): Enterprise Document OCR, Form Parser, Layout Parser and custom extractors are distinct products/charges. Compare the selected processor, applicable consumption tier and add-ons; do not treat a text OCR quote as the complete marksheet-extraction quote.
- [Microsoft cost-estimation guide](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/how-to-guides/estimate-cost): estimate using processed pages, selected region, model and payment option in the Azure calculator. Dynamic regional prices were not resolved here, so no Azure numeric quote is asserted.

These OCR products primarily expose page/model-based billing; an optional language-model explanation/extraction stage would have its own usage accounting. We currently use local OCR plus a conservative field parser, not an LLM per-document call.

## Calculator

`ai-service/scripts/estimate_ocr_cost.py` estimates API page spend from an explicit supplied quote. It does not call any provider, assume a current exchange rate, apply free credits, or select a vendor.

Example only, using the AWS basic-OCR example rate: `python ai-service/scripts/estimate_ocr_cost.py --pages-per-student 20 --students 100 --retry-percent 10 --price-per-1000-pages 1.50 --currency USD`.

This gives 2,200 expected billed pages, $3.30 API spend total and $0.033 per student. It excludes structured extraction, hosting, storage, taxes, manual review and other costs. It is not the total cost to serve a student or a forecast of our actual traffic. Convert with `--inr-per-currency-unit` only when an actual quoted conversion rate is supplied.

Total per-student cost should include: processed pages/retries x selected API SKU + allocated local compute/idle hosting + storage/transfer + explanation-model usage if enabled + measured reviewer minutes x staff rate + support/operational overhead. Page limits for the commercial plans remain undecided until these inputs and real-document quality results exist. Do not change previously agreed plan duration/pricing from this calculation alone.
