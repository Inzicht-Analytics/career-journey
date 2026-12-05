# Career Journey DevPilot pilot

The workflow carries a patch from verification to a draft pull request. Pull
requests that change the pilot files exercise the exported-input path in the
verify job using the checked-in accessibility patch. After the workflow is on
`main`, manually run **DevPilot Career Journey pilot** from `main` to enable
the publishing job.

For a patch exported by DevPilot, supply `proposal_base` from the verified
sandbox request's `commit_sha`, `proposal_sha256` from the export, and
`proposal_patch` as `base64 -w0` of its exact patch bytes. The export must be no
larger than 32 KiB and only edit the existing discovery component. The base
must match `main` at dispatch. GitHub stores dispatch inputs, so send only
patches intended for this public repository. A dispatch with all three inputs
blank runs the original prepared patch while it still applies.

- Verification uses a read-only GitHub token with checkout credential
  persistence disabled. It prepares the exact staged Git tree, installs locked
  dependencies with scripts disabled, and checks TypeScript and the Career
  Journey unit tests in a network-disabled container. The daemon must report
  seccomp and enforce CPU, memory, and process limits.
- Publishing starts on a fresh runner. It independently checks the base, patch
  digest, and staged tree from verification before using the Career Journey
  workflow token to create the pilot branch and open a draft PR. A retry reuses
  an existing branch only if it contains the same change at the same base.
- GitHub must allow Actions to create pull requests in this repository. A
  repository or organization owner may need to enable **Allow GitHub Actions
  to create and approve pull requests** under Actions settings. The workflow
  creates drafts and does not merge, approve, or deploy them.

The development cloud Docker daemon can run the tests but reports that it
cannot enforce resource limits. Use the GitHub-hosted verify job as the
isolation gate. A cloud smoke test alone does not clear that gate.
