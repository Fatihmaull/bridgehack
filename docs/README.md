# NetCircle Documentation

This directory is the complete design and handoff record for NetCircle. A new
team member or agent should be able to understand the product, implementation,
current status, risks, and next work from this repository alone.

Start with the root [`AGENTS.md`](../AGENTS.md), then read
[`project-status-and-handoff.md`](project-status-and-handoff.md).

## Reading map

| Document | Purpose |
| --- | --- |
| [Project brief](project-brief.md) | Problem, users, positioning, value, and scope |
| [Product requirements](product-requirements.md) | Functional and non-functional requirements |
| [Architecture](architecture.md) | System components, flows, and deployment shape |
| [Domain model](domain-model.md) | Entities, states, invariants, and terminology |
| [Netting engine](netting-engine.md) | Deterministic calculation and canonical payload |
| [Smart contract](smart-contract.md) | Soroban interface, lifecycle, errors, and storage |
| [Web application](web-application.md) | Dashboard behavior and local server |
| [Fystack integration](fystack-integration.md) | Treasury adapter boundary and verification plan |
| [Security, trust, and legal](security-trust-and-legal.md) | Threat model and production constraints |
| [Testing and verification](testing-and-verification.md) | Test suites, commands, and evidence rules |
| [Deployment and operations](deployment-and-operations.md) | Testnet deployment and operational runbook |
| [Demo and submission](demo-and-submission.md) | Demo scenarios, narrative, and submission checklist |
| [Decisions and risks](decisions-and-risks.md) | Decision log, prior art, and open risks |
| [Project status and handoff](project-status-and-handoff.md) | Current state, blockers, and prioritized next work |
| [Agent workflow](agent-workflow.md) | How future agents should plan, edit, verify, and report |
| [Handoff brief 19 Dec](handoff-brief-19dec.md) | Start here to finish the Build Your Bridge submission: context, P0 tasks, DoD, checklist |
| [Submission copy 19 Dec](submission-copy-19dec.md) | Paste-ready submission copy without placeholders |
| [Master prompt](master-prompt-gpt.md) | Copy-paste prompt that hands this submission to another agent end to end |

## Documentation principles

- The root README is judge-facing and concise.
- This directory is complete and explicit, including limitations and unfinished
  work.
- Status claims must be dated and backed by code, tests, contract IDs,
  transaction hashes, or integration logs.
- Planned behavior must never be written as implemented behavior.
- Update the handoff document whenever a major task changes project status.
