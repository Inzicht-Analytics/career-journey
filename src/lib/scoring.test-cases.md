# Fit scoring test cases

These are manual acceptance scenarios for the first deterministic scoring version.

1. Remote Lead Technical Business Analyst at a wealth / fintech company, with REST, SQL, Jira, UAT and a ZAR monthly range overlapping R70k–R90k: should score strongly.
2. Junior on-site role with no technical responsibilities: should score materially lower and raise a remote suitability flag.
3. Contract role with strong fit: should not receive an employment-type penalty.
4. Role with no salary disclosure: salary dimension should remain neutral (50/100) and show an explicit unknown flag.
5. UK salary in GBP: do not compare as if it were ZAR; show a conversion caveat and require an exchange-rate source/date before normalising.
6. Hybrid role: raise a verification flag; do not assume it meets the short-onboarding-then-remote requirement.
