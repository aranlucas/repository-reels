.PHONY: ci ci-checks ci-lint ci-format ci-baseline ci-test ci-verify ci-build ci-e2e

ci: ci-checks
	$(MAKE) ci-e2e

ci-checks: ci-lint ci-format ci-test ci-verify ci-build

ci-lint:
	pnpm lint

ci-format:
	pnpm format:check

ci-test: ci-baseline
	pnpm test

ci-verify: ci-format
	pnpm verify

ci-build:
	pnpm build

ci-e2e:
	pnpm exec e2e run --reporter list,junit

ci-baseline:
	@set -eu; \
	baseline=$$(mktemp -d); \
	trap 'rm -rf "$$baseline"' EXIT; \
	git show 44b49162a583a5cae9c98e04a274acd4f5273d5d:scripts/serve.mjs > "$$baseline/serve.mjs"; \
	cp scripts/output.mjs "$$baseline/output.mjs"; \
	if REELS_TEST_SERVER="$$baseline/serve.mjs" pnpm exec vitest run test/scripts/serve.test.mjs \
		-t 'suffix byte ranges' --reporter=json --outputFile="$$baseline/report.json"; then \
		echo 'Pre-fix server unexpectedly accepted suffix range'; \
		exit 1; \
	fi; \
	node --input-type=module -e "\
		import assert from 'node:assert/strict'; \
		import { readFileSync } from 'node:fs'; \
		const report = JSON.parse(readFileSync(process.argv[1], 'utf8')); \
		const cases = report.testResults.flatMap(result => result.assertionResults); \
		const regression = cases.find(result => result.title === 'suffix byte ranges return the final bytes for media clients'); \
		assert.equal(regression?.status, 'failed'); \
		assert.match(regression.failureMessages.join('\n'), /416/); \
		assert.match(regression.failureMessages.join('\n'), /206/);" "$$baseline/report.json"
