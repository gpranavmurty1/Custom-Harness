# Practices Discovery Questions

Already settled, so not asked again: every change goes through a pull request and needs approval from someone other than its author, developers do not pair, and the product owner and lead developer approve each other's work in writing.

## Q1. [Release engineer] How should developers' work reach the main copy of the code?

A. Small, short-lived branches that join `main` often, each through a pull request
B. Longer-lived branches, one for each large feature, joined through a pull request when finished
C. A separate `develop` branch first, then `main` at each release
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q2. [Release engineer] Who must approve a pull request written by the lead developer?

A. Another developer only. The product owner approves each finished piece of work, not each pull request
B. Another developer and the product owner, on every pull request
C. The product owner only
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q3. [Release engineer] Build a thin end-to-end slice first? A walking skeleton is a minimal version that runs the whole way through, built first to prove the pieces connect before the real features go in.

A. Yes
B. No
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. [Release engineer] When should developers write automated tests?

A. Straight after building each part
B. Before building each part, so the test defines the goal (test-driven development)
C. Customer scenarios before building, and detailed tests after
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Release engineer] What must pass before a change can join `main`? Coverage is the share of the code that the automated tests run.

A. All tests pass, and coverage is at least 80%
B. All tests pass, with no coverage target
C. All tests pass, with a different coverage target
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q6. [Release engineer] How should new versions reach customers? A staging site is a private copy used for checking.

A. Each approved change goes to staging automatically. Going live needs approval from the product owner and the lead developer
B. Each approved change goes to staging automatically. Going live needs approval from one of them
C. Each approved change goes live automatically
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q7. [Release engineer] How should code style be kept consistent?

A. Tools format and check the code automatically, and a failed check blocks the pull request
B. Tools check the code, but only give warnings
C. Reviewers check style by eye
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q8. [Release engineer] Should automatic security checks run on every pull request? They look for leaked passwords and for outside software with known weaknesses.

A. Yes, and a serious finding blocks the pull request
B. Yes, but only as warnings
C. No, not in the first version
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Branches: small, short-lived branches join `main` often, each through a pull request (Q1)
- Lead developer's pull requests: another developer approves each one, and the product owner approves each finished piece of work (Q2)
- First slice: a minimal version that runs the whole way through is built first (Q3)
- Tests: written straight after building each part (Q4)
- Before joining `main`: all tests pass, and coverage is at least 80% (Q5)
- Releases: approved changes go to a private staging copy automatically, and going live needs both the product owner and the lead developer (Q6)
- Code style: tools format and check the code, and a failed check blocks the pull request (Q7)
- Security: automatic checks run on every pull request, and a serious finding blocks it (Q8)
- Saved as firm project rules: the app's code stays in its own folder in this repository, and the running cost stays at or below about ₹1,000 a month (agreed in earlier steps)

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
