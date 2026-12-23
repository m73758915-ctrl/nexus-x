# Firebase — what this project uses

| | |
|---|---|
| Project | `ofoq-27fc6` |
| Project number | `81061219700` |
| Firestore | `me-west1`, database `(default)` |
| Auth providers | Email/Password (the site's own forms), Google (enabled, not wired to a button yet) |
| Owner address | `m73758915@gmail.com` — also in `firestore.rules` and in `NEXT_PUBLIC_ADMIN_EMAILS` |
| Plan | Spark (free). No Blaze, no billing, no card. |

## What the site reads from the environment

Six public values plus the owner address, all set in Vercel → Settings → Environment Variables:

- `NEXT_PUBLIC_FIREBASE_API_KEY`
- `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`
- `NEXT_PUBLIC_FIREBASE_PROJECT_ID`
- `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`
- `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`
- `NEXT_PUBLIC_FIREBASE_APP_ID`
- `NEXT_PUBLIC_ADMIN_EMAILS`

These are public by design: they name the project and nothing else. What protects a person's data is `firestore.rules`, which lets a signed-in visitor read and write only their own document and lets the owner address read all of them.

## The data

One document per account at `users/{uid}`:

```
users/{uid}
  schema: 1
  email: "someone@example.com"
  updatedAt: 1766500000000          // client milliseconds, last save
  data: {                           // the exact JSON strings the stores keep
    "nexus-xp-v1": "{\"total\":651,…}",
    "nexus-life-v1": "…",
    …
  }
```

The keys are the same ones the site already writes to `localStorage`, which is what makes the first sign-in a copy rather than a migration. A visitor who never signs in keeps everything in their browser and nothing is sent anywhere.

## Authorised domains

Authentication → Settings → Authorized domains must contain `nexus-x-ruddy.vercel.app` (and `localhost` for local work). Without it, sign-in fails with an unauthorised-domain error.

## Turning accounts on in a new environment

1. Paste `firestore.rules` into Firestore → Rules → Publish.
2. Enable Email/Password in Authentication → Sign-in method.
3. Add the seven variables above, then redeploy.
