.PHONY: build-MorningDigestFunction
build-MorningDigestFunction:
	pnpm install --frozen-lockfile
	pnpm exec tsc --outDir "$(ARTIFACTS_DIR)"
