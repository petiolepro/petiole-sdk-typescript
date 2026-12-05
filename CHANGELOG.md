# Changelog

## 0.4.0 (2026-12-05)

On the API's release 0.12.0 (2026-12-04). Nothing that worked before
changes:

- `applyColorCorrection(pixels, reference)` corrects a photo's colours by
  the numbers of a `color_reference`, which Colour calibration and Leaf
  greenness give, exactly as the platform does: an `ImageData` or RGBA
  bytes in, new ones of the same kind out, alpha kept. It passes the
  platform's test vectors for every model, `white_black`, `white`,
  `matrix` and `none`, in Node and in a browser.
- A `Workflow` says its `slug`, the name a request calls it by
  (`leaf_area`), which runs the version live now; its id goes on working.
  And `inputs.pad`, what its photo must show of the calibration pad: the
  pads it takes and whether it needs their scale or their colours.
- The calibration pads' types, `Pad` and `PadRegistry`, as
  `GET /v1/pads` answers.
- A property of the object types' registry may say `valueWords`: each of
  its values in words, a label and a hint, such as why a photo is to be
  retaken.

## 0.3.0 (2026-11-30)

On the API's release 0.9.0 (2026-11-30). Breaking, so a minor version
before 1.0:

- A webhook's headers are `Petiole-Signature` and `Petiole-Delivery`,
  and `SIGNATURE_HEADER` and `DELIVERY_HEADER` name them. The API has
  sent no webhook yet, so no receiver has to change.

## 0.2.0 (2026-11-30)

On the API's release 0.8.0 (2026-11-30). Breaking, so a minor version
before 1.0:

- A `Model` no longer says what runs it or its weights: `family`,
  `runtime` and `version` are gone, and so is a prediction's
  `model.version`. A model's `id` is its name and its release,
  `leaf-detector-1-0`; `models.get`, `status` and `predict` still take
  its name alone, `leaf-detector`, for the release the API has now.
- A `Model` says `release`, `tags`, `credits` (its planned price per
  photo, in credits to a thousandth), `foundation` (a general model
  Petiole's own build on), and, when known, `parameters` and
  `latencyMs`.
- A `Workflow` says `tags`, `credits` (an analysis's planned price) and
  `models`, the ids of the models it runs.
- An `Analysis` says `batchId`, the batch it is an item of, or null.
- The types of the API's batches (`Batch`, `BatchItem`, `CreateBatch`
  and the rest); a client method for them comes later.
- `Usage` says the predictions made, by day and model, as
  `UsagePredictions`.
- A new README: an overview, quick start, authentication, error handling,
  webhooks, versioning, security and a section for organisations. Written
  in the public repository on 2026-11-18 as 0.1.2, which was not
  published, so it comes with this version.
- The package names its source by the organisation's new name on
  GitHub, [petiolepro/petiole-sdk-typescript](https://github.com/petiolepro/petiole-sdk-typescript);
  the old address, under `getpetiole`, redirects there.

## 0.1.1 (2026-11-08)

- The package names its source, [getpetiole/petiole-sdk-typescript](https://github.com/getpetiole/petiole-sdk-typescript),
  which publishes it from now on, with npm's provenance.
- The README says where the source is and how to work on it.

No change to the code.

## 0.1.0 (2026-11-08)

The first version, on the API's v1 (`openapi.yaml` of 2026-11-08):

- `Petiole`, with the key from `PETIOLE_API_KEY` and the URL from
  `PETIOLE_BASE_URL`.
- Models: `list`, `iterate`, `get`, `status`, `waitUntilReady` and
  `predict`, which waits for a model that is starting.
- Analyses: `petiole.analyze` (send, wait, result), `create`, `get`,
  `list`, `iterate`, `wait`, `result` and `delete`.
- Uploads: `create` and `upload`, the PUT to the signed URL.
- Workflows, object types and usage.
- `verifyWebhook` on Web Crypto, for the webhook's signature header.
- An Idempotency-Key on every POST, kept across its retries; retries of
  what may pass, never of a quota; a timeout per attempt; `AbortSignal`.
- `@petiole/sdk/node`: `imageFromPath`.
