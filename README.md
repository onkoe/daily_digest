# daily_digest

My morning digest.

Run the following with Node.js 24, pnpm, and AWS SAM installed.

```bash
pnpm install --frozen-lockfile
pnpm typecheck
sam build
```

## Deploy

Use these commands:

```bash
uvx --from aws-sam-cli sam build --build-in-source
uvx --from aws-sam-cli sam deploy --guided --profile crate-digest --region us-east-2 --stack-name crate-digest
```

Note that some things in `app.ts` and `template.yaml` are hardcoded. You'll want to change them for your own usage.
