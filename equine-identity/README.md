# ASCA → Pollinations → JDS Equine Identity
Status: source references registered; photo binaries, model authentication and generated outputs unverified. No production deployment.
## Quick start (Node 20+)
Run from repository root:
```sh
node equine-identity/pipeline.mjs plan atlas
node equine-identity/pipeline.mjs ingest atlas
```
The second command downloads the original public ASCA media route to a local temporary directory (or EQUINE_ASSET_DIR). It must succeed and the actual image must be inspected before further steps. Recover original media through authorized ASCA storage if the route fails. Preserve hash and source metadata. Do not commit original binaries to this public repository without rights review.
## Identity gate
Confirm cross-site reuse and third-party processing rights; remove any people or other unnecessary content from the reference using an approved derivative workflow and retain provenance. If the reference contains people, do not submit it until appropriately cropped and the new derivative/hash recorded. Record observed coat, facial markings, left/right leg markings, mane, tail, proportions and unknown features. Set rightsApproved=true, reviewStatus=source-verified, visualIdentity and sourceSha256 only after actual review. Do not infer hidden markings or ownership. The nine named horses are ASCA references, not automatically JDS-owned horses.
## One-image pilot
Check current model catalog https://gen.pollinations.ai/v1/models for image-edit support and permitted budget. Use a scoped secret key from https://enter.pollinations.ai/keys in the local environment, not browser or repo. Set POLLINATIONS_KEY and POLLINATIONS_IMAGE_MODEL outside source control. Explicitly approve a one-request budget.
```sh
node equine-identity/pipeline.mjs generate atlas left-profile --allow-generation
```
The runner retains the raw API response and a pending review record. Decode the actual response format, validate dimensions and image type, and compare identity with source. Never blindly retry a failed/uncertain paid request: reconcile the receipt first. No generation from page loads. Provider docs: https://gen.pollinations.ai/docs
## Output workflow
Pilot one horse and one angle, then nine views per horse only after acceptance and budget approval. Use left/right, front/rear, three-quarter, face, coat/mane, and hooves; label unknown views synthetic/unverified. Approve assets explicitly in manifest. Use original photographs for factual profiles and clearly label synthetic assets. Store approved images in durable storage; do not rely on transient provider URLs. Create WebP/AVIF derivatives for site.
## 3D integration boundary
Existing animated GLBs remain the animation foundation. Generated reference photographs are not geometry, UV atlases or animation clips. Map approved identities onto rig-compatible meshes only after UV/material mapping, conformation review, skin weights and animation checks; do not assign ASCA names to generic horses. Validate idle/walk/run, ground contact, silhouette, mobile performance and clickable barn navigation. Reuse geometry only for compatible body shapes. Integrate into the pasture on a separate tested preview, not production.
## Acceptance
- 9 source profiles and asset IDs registered; verify all originals and SHA-256 values.
- Pilot one image with approved budget, review source consistency and label generated content.
- Verify all published assets and mobile runtime; original photos remain immutable.
- No keys in client bundles, no unbounded generation, no silent production replacement.
