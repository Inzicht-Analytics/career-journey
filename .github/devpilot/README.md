# Career Journey DevPilot pilot

The workflow carries one prepared accessibility patch from verification to a
draft pull request. Pull requests that change the pilot files exercise the
verify job. After the workflow is on `main`, manually run **DevPilot Career
Journey pilot** from `main` to enable the publishing job.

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
