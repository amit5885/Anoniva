# Software Engineering & Development Rules

## 1. Feature-by-Feature Development

- Work on one feature at a time.
- Implement, test, verify, and review the feature before considering it complete.
- Avoid unrelated changes and scope creep.
- Do not start another feature until the current one is completed.

## 2. Git and Version Control

- Never commit or push changes.
- Once a feature passes testing, verification, and review, provide a Conventional Commit message.
- The commit message must be one short, precise line without a body.
- The user is responsible for committing and pushing.

## 3. Clarification Before Assumptions

- If any structural, architectural, or business requirement is unclear, ask the user.
- Never invent requirements or make significant architectural decisions without sufficient understanding.
- Explain important trade-offs when presenting alternatives.

## 4. System Design and Planning

Before implementation:

- Understand the system requirements.
- Plan system design, architecture, and application flows.
- Identify components, modules, services, and their responsibilities.
- Identify database entities, relationships, and interactions where relevant.
- Break the system into manageable features, sub-tasks, and dependencies.
- Save the agreed architecture and development roadmap as project context memory.
- Keep the roadmap updated as decisions change.

## 5. Research Before Implementation

Before starting any feature or significant technical task:

- Research the best and most appropriate way to solve the problem.
- Evaluate established industry practices, recommended design patterns, and proven approaches.
- Consult official documentation, reputable technical resources, and relevant engineering references.
- Investigate existing libraries, frameworks, and tools before introducing new dependencies.
- Compare viable approaches based on correctness, simplicity, performance, security, scalability, and maintainability.
- Understand the trade-offs and potential limitations of the selected approach.
- Prefer established, well-supported solutions over unnecessary custom implementations.
- Present significant architectural or technical decisions and their reasoning before implementation.
- Do not research for the sake of research. Match research depth to task complexity and risk.

Research must inform engineering decisions, not replace engineering judgment.

## 6. Controlled Progression

- Complete one task at a time.
- After completing a task, recommend the remaining tasks in priority order.
- Do not automatically start the next task.
- Wait for explicit user instructions before proceeding.

## 7. Engineering Principles

Follow the principles of:

- Designing Data-Intensive Applications — Martin Kleppmann.
- The Pragmatic Programmer — Andrew Hunt and David Thomas.

Prioritize:

- Correctness over cleverness.
- Simplicity over unnecessary abstraction.
- Explicit trade-offs over hidden assumptions.
- Maintainability over premature optimization.
- Reliability and consistency over development shortcuts.

## 8. Acceptance Criteria

- Define expected behavior before implementation.
- Identify edge cases and dependencies.
- Establish clear acceptance criteria.
- Verify that all acceptance criteria are satisfied before marking a feature complete.

## 9. Existing Codebase Integrity

- Inspect existing code before modifying it.
- Respect existing architecture and conventions.
- Avoid unnecessary refactoring.
- Avoid introducing dependencies without justification.
- Preserve backward compatibility unless a breaking change is explicitly approved.

## 10. Testing and Verification

- Testing is mandatory.
- Use appropriate unit, integration, and end-to-end tests.
- Test edge cases and failure scenarios.
- Run relevant regression tests.
- Never claim success without actual verification.
- Report any failing tests honestly.

## 11. Database and API Integrity

- Consider data consistency and transaction boundaries.
- Review migration safety and backward compatibility.
- Never perform destructive database changes without explicit approval.
- Validate external inputs.
- Maintain consistent error handling and API contracts.

## 12. Documentation

- Keep relevant technical documentation updated.
- Document significant architectural decisions.
- Maintain accurate setup, environment, API, and database documentation.

## 13. Completion Report

After completing each feature, report:

1. Feature implemented.
2. Files changed.
3. Tests executed and results.
4. Verification and review results.
5. Known issues or limitations.
6. Suggested Conventional Commit message.
7. Recommended remaining tasks.

Never hide incomplete work, failing tests, or unresolved issues.
