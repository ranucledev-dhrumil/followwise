# Decisions for PLAN-0018 (authored by the orchestrator; the planner must not copy or change this text)
Executor step: insert the row below into README section 14.1 between D-115 and D-117, verbatim.

| D-116 | Keep-alive: production Render free-tier /health pings use UptimeRobot (free plan, 5-minute interval) instead of the GitHub Actions keep-alive repository (`followwise-keepalive`), avoiding 60-day schedule expiry and keeping Render warm. | External 5-minute health monitoring replaces GitHub Actions keep-alive. |
