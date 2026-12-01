#!/usr/bin/env bash
# FollowWise verification. Run from the repository root in Git Bash.
#   scripts/verify.sh            full run (backend tests, frontend lint/typecheck/test/build, static checks)
#   scripts/verify.sh --quick    static checks only (seconds)
#   scripts/verify.sh --names "testA testB"   also report FOUND/MISSING for these test names
# It only reads files and runs builds and tests. It never changes files or runs git commands that write.
set -u
QUICK=0; NAMES=""
while [ $# -gt 0 ]; do
  case "$1" in
    --quick) QUICK=1 ;;
    --names) shift; NAMES="${1:-}" ;;
  esac
  shift
done
FAILS=0
pass(){ echo "PASS  $1"; }
fail(){ echo "FAIL  $1"; FAILS=$((FAILS+1)); }
warn(){ echo "WARN  $1"; }

echo "== static checks =="
echo "branch: $(git branch --show-current)"
n=$(git ls-files --others --exclude-standard | grep -E '\.(exe|msi|zip|dump|jar)$' | wc -l)
[ "$n" -eq 0 ] && pass "no binaries or archives untracked" || fail "binaries or archives present: $(git ls-files --others --exclude-standard | grep -E '\.(exe|msi|zip|dump|jar)$' | head -3 | tr '\n' ' ')"
git diff --ignore-cr-at-eol --quiet -- AGENTS.md && pass "AGENTS.md unchanged" || fail "AGENTS.md was modified"
n=$(git ls-files | grep -E '(^|/)\.env($|\.)' | grep -v '\.env\.example$' | wc -l)
[ "$n" -eq 0 ] && pass "no .env file tracked" || fail ".env file tracked"
n=$(git ls-files | grep -v '^scripts/verify\.sh$' | xargs grep -l -E 'BEGIN (RSA |EC )?PRIVATE KEY|xkeysib-|AKIA[0-9A-Z]{16}' 2>/dev/null | wc -l)
[ "$n" -eq 0 ] && pass "no obvious secrets in tracked files" || fail "possible secrets in tracked files"
n=$(grep -rln "@Transactional" backend/src/main/java --include='*Controller.java' | wc -l)
[ "$n" -eq 0 ] && pass "no @Transactional in controllers" || fail "@Transactional in a controller"
n=$(grep -rn "toLowerCase()" backend/src/main/java | wc -l)
[ "$n" -eq 0 ] && pass "no locale-less toLowerCase" || fail "toLowerCase() without Locale: $n"
n=$(grep -rn "e\.getMessage()\|ex\.getMessage()" backend/src/main/java --include='*.java' | grep -v -E 'log\.|Parser|String msg' | wc -l)
[ "$n" -eq 0 ] && pass "no exception text copied outside parsers/logs" || warn "$n getMessage() uses to review"
n=$(grep -rn "printStackTrace\|System\.out" backend/src/main/java | wc -l)
[ "$n" -eq 0 ] && pass "no printStackTrace/System.out in main" || fail "printStackTrace/System.out in main"
ls backend/src/main/resources/db/migration | sed -E 's/^V([0-9]+)__.*/\1/' | sort -n | awk 'NR>1 && $1!=prev+1{bad=1} {prev=$1} END{exit bad}' && pass "migrations contiguous" || fail "migration numbering gap"
grep -oE '^\| D-[0-9]+' README.md | sed -E 's/[^0-9]//g' | sort -n | awk 'NR>1 && $1!=prev+1{bad=1} {prev=$1} END{exit bad}' && pass "decision log contiguous" || fail "decision log gap or duplicate"
[ "$(grep -oE '^\| D-[0-9]+' README.md | sort | uniq -d | wc -l)" -eq 0 ] && pass "no duplicate decision IDs" || fail "duplicate decision IDs"
grep -q "Next task" docs/STATUS.md && pass "STATUS has Next task" || fail "STATUS missing Next task"
if [ -n "$NAMES" ]; then
  echo "== required test names =="
  for nme in $NAMES; do
    if grep -rq -E "(void $nme\(|['\"]$nme['\"])" backend/src/test frontend/src 2>/dev/null; then echo "FOUND   $nme"; else echo "MISSING $nme"; FAILS=$((FAILS+1)); fi
  done
fi

if [ "$QUICK" -eq 0 ]; then
  echo "== backend tests =="
  line=$( (cd backend && mvn test 2>&1) | grep -E 'Tests run:.*Skipped: [0-9]+$' | tail -1)
  echo "$line"
  echo "$line" | grep -q 'Failures: 0, Errors: 0' && pass "backend suite green" || fail "backend suite not green"
  echo "== frontend =="
  (cd frontend && npm run lint >/dev/null 2>&1) && pass "lint" || fail "lint"
  (cd frontend && npm run typecheck >/dev/null 2>&1) && pass "typecheck" || fail "typecheck"
  tl=$( (cd frontend && npm test 2>&1) | grep -E 'Tests ' | tail -1); echo "$tl"
  echo "$tl" | grep -q 'failed' && fail "frontend tests failed" || pass "frontend tests"
  (cd frontend && npm run build >/dev/null 2>&1) && pass "build" || fail "build"
  before=$(git status --short | md5sum)
  (cd frontend && npm run api:types >/dev/null 2>&1)
  after=$(git status --short | md5sum)
  git diff --quiet -- frontend/src/lib/api/schema.ts && pass "api:types leaves schema.ts unchanged" || warn "schema.ts differs from generated (commit it or regenerate)"
fi
echo
[ "$FAILS" -eq 0 ] && echo "RESULT: ALL CHECKS PASSED" || echo "RESULT: $FAILS CHECK(S) FAILED"
exit "$FAILS"
