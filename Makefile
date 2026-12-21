.PHONY: build-MorningDigestFunction
build-MorningDigestFunction:
	pnpm install --frozen-lockfile
	pnpm exec esbuild app.ts --bundle --platform=node --target=node24 \
	  --loader:.md=text --outfile="$(ARTIFACTS_DIR)/app.js"
